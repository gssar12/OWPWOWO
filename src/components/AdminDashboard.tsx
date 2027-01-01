import React, { useState, useEffect, useMemo, useRef, useCallback, Suspense, useDeferredValue } from 'react';
import {
  Building2, Users, AlertTriangle, Plus, Search,
  ArrowRight, Lock, Eye, EyeOff, Clock, ShieldCheck, History,
  TrendingUp, LayoutGrid, Menu, X, Bell, CreditCard, ClipboardList, Package,
  Settings, UserPlus, ChevronRight, ChevronDown, Sparkles, KeyRound,
  LogOut, ShieldAlert, RotateCcw, Unlock, RefreshCw, Check,
  Sliders, Wallet, LifeBuoy, Activity, Globe, Fingerprint
} from 'lucide-react';
import {
  TailorShop, User, PlatformAnnouncement, AdminActionLog, SubscriptionPlanId,
  AdminRole, AdminPermission, AdminAccount, AdminSession, SensitiveActionRequest,
  ShopProductTypes, ShopFeatures, PlatformPlanConfig, FinanceLedgerEntry,
  SupportTicket, SystemMonitoringSnapshot, GlobalPlatformSettings,
  AlertTriageRecord, AlertTriageStatus
} from '../types';
import {
  getVerifiedAdminSession, isOfflineAdminSessionActive, clearAdminSession, hasAdminPermission,
  getAdminAccounts, createAdminAccount, updateAdminAccount,
  deleteAdminAccount, ROLE_DEFAULT_PERMISSIONS, ROLE_LABELS, PERMISSION_LABELS,
  PERMISSION_CATEGORIES, ALL_ADMIN_PERMISSIONS, ADMIN_ROLE_PRESETS
} from '../utils/rbacSecurity';
import {
  fetchMonitoringSnapshotApi,
  fetchPlatformPlansApi,
  fetchFinanceLedgerApi,
  fetchSupportTicketsApi,
  fetchGlobalPlatformSettingsApi,
  loadCachedGlobalPlatformSettings,
  fetchAlertTriageMapApi,
  updateAlertTriageApi,
  patchShopOnServerWithReason
} from '../services/adminControlApi';
import { RoleInsignia } from './AdminRoleInsignia';
import { TailorLogoMark } from './AppLogo';
import { PWAInstallButton } from './PWAInstallControl';
import {
  isPortalGateUnlocked,
  lockPortalGate,
  generateSecureId
} from '../utils/cryptoSecurity';
import {
  getAdminShops, addAdminShop, updateAdminShop, deleteAdminShop,
  extendShopSubscription, adjustShopSubscriptionDays, getShopSubscriptionDetails,
  isAdminAuthenticated, setAdminAuthenticated, toggleShopActive, updateShopPlan,
  toggleShopAutoRenew, updateShopQuotas,
  ADMIN_PLAN_CATALOG, resolveNormalizedPlanKey,
  calculatePlatformAnalytics, purgeAllRunningInstances,
  getPlatformAnnouncement, savePlatformAnnouncement, fetchPlatformAnnouncementFromServer,
  getAdminActionLogs, logAdminAction, clearAdminActionLogs, exportSingleShopJSON,
  updateShopFeatures, updateShopProductTypes, setShopSubscriptionCustomDate, setShopSuspension,
  resetShopOrdersOnly, getWorkshopLiveStats, getAdministrativeAlerts,
  batchExtendShops, batchToggleActive, batchDeleteShops, importPlatformBackupJSON,
  exportPlatformVaultBackupJSON, restorePlatformBackupJSON,
  fetchServerAdminAuditLogs, fetchAdminShopsFromServer,
  WorkshopLiveStats
} from '../utils/adminStorage';
import {
  verifyAdminPinOnServer, logoutAdminOnServer,
  loginAdminUnifiedOnServer, isAdminPinRequired,
  updateAdminSecurityOnServer, updateAdminRoleCredsOnServer,
  fetchAdminAccountsFromServer, createAdminAccountOnServer,
  updateAdminAccountOnServer, deleteAdminAccountOnServer,
  simulateWorkshopOnServer, fetchWorkshopUsersFromServer,
  clearAllLockouts, addSecurityLog,
  getRegisteredAccounts, setRegisteredAccounts as persistRegisteredAccounts, createWorkshopUserOnServer,
  updateRegisteredAccountPasswordConfirmed, deleteRegisteredAccount, toggleRegisteredAccountActiveConfirmed,
  updateRegisteredAccount, saveShopProfile, setCurrentUser, setSimulationSession, RegisteredAccount,
  getAdminInactivityLimitMs, setAdminInactivityMinutes, fetchAdminBootstrapStatus,
  fetchAdminSecurityOverview, updateAdminSecurityPolicyOnServer, clearServerLockoutsOnServer,
  revokeAllAdminSessionsOnServer, fetchSecuritySnapshotFromServer,
  fetchAdminPasskeysOverview, registerAdminBiometricPasskey, removeAdminBiometricPasskey,
  regenerateAdminRecoveryCodesOnServer, loginAdminBiometricOnServer, tryBridgeServerAdminSessionFromFirebase,
  type AdminPasskeySummary, type ServerSecurityOverview, type ServerSecurityPolicy
} from '../utils/authStorage';
import {
  auth,
  FirebaseUser,
  isAdminGoogleUser,
  signInWithGooglePopup,
  signOutFirebase,
  subscribeToFirebaseAuth
} from '../lib/firebase';
import { syncAdminVaultWithCloud, deleteAdminVaultEntityFromCloud } from '../services/cloudSyncService';
import { pullAdminAuthFromCloud } from '../services/adminCloudAuthService';
import { getStoredOrders, getStoredFabrics } from '../utils/storage';
import {
  ensureStressWorkshopSeededOnce,
  injectStressLoadToWorkshop,
  clearWorkshopStressData
} from '../utils/stressWorkshopSeed';
import { AdminNavGroupId, AdminTab } from './admin/adminTypes';
import { AdminCommandPalette } from './admin/AdminCommandPalette';
import {
  buildAdminBreadcrumbs,
  buildAdminNavGroups,
  canAccessAdminTab,
  getAdminTabMeta,
  resolveAuthorizedAdminTab
} from '../utils/adminNavigation';
import { Button, ModalShell, OptionTile, SegmentedTabs, Select, StatusBadge } from './ui/DesignSystem';
import { normalizeNumericDigits, hasAnyOfflineAdminConfigured } from '../utils/offlineAuth';
import { getAdminBearerToken } from '../utils/sessionTokens';
import { copyTextToClipboard } from '../utils/clipboard';
import { lazyWithRetry, LazyChunkErrorBoundary } from '../utils/lazyWithRetry';

import { LoginModal } from './LoginModal';
const LazySensitiveActionConfirmModal = lazyWithRetry(() =>
  import('./SensitiveActionConfirmModal').then((m) => ({ default: m.SensitiveActionConfirmModal }))
);
const LazyAdminShopModal = lazyWithRetry(() =>
  import('./AdminShopModal').then((m) => ({ default: m.AdminShopModal }))
);
const LazyAdminShopPermissionsModal = lazyWithRetry(() =>
  import('./AdminShopPermissionsModal').then((m) => ({ default: m.AdminShopPermissionsModal }))
);

const LazyOverviewTab = lazyWithRetry(() =>
  import('./admin/OverviewTab').then((m) => ({ default: m.OverviewTab }))
);
const LazyShopsTab = lazyWithRetry(() =>
  import('./admin/ShopsTab').then((m) => ({ default: m.ShopsTab }))
);
const LazySubscriptionsTab = lazyWithRetry(() =>
  import('./admin/SubscriptionsTab').then((m) => ({ default: m.SubscriptionsTab }))
);
const LazyUsersTab = lazyWithRetry(() =>
  import('./admin/UsersTab').then((m) => ({ default: m.UsersTab }))
);
const LazyOpsTab = lazyWithRetry(() =>
  import('./admin/OpsTab').then((m) => ({ default: m.OpsTab }))
);
const LazyAnalyticsTab = lazyWithRetry(() =>
  import('./admin/AnalyticsTab').then((m) => ({ default: m.AnalyticsTab }))
);
const LazyGovernanceTab = lazyWithRetry(() =>
  import('./admin/GovernanceTab').then((m) => ({ default: m.GovernanceTab }))
);
const LazyWorkshopDetailView = lazyWithRetry(() =>
  import('./admin/WorkshopDetailView').then((m) => ({ default: m.WorkshopDetailView }))
);
const LazyFeaturesControlTab = lazyWithRetry(() =>
  import('./admin/FeaturesControlTab').then((m) => ({ default: m.FeaturesControlTab }))
);
const LazyFinanceControlTab = lazyWithRetry(() =>
  import('./admin/FinanceControlTab').then((m) => ({ default: m.FinanceControlTab }))
);
const LazySupportCenterTab = lazyWithRetry(() =>
  import('./admin/SupportCenterTab').then((m) => ({ default: m.SupportCenterTab }))
);
const LazyMonitoringTab = lazyWithRetry(() =>
  import('./admin/MonitoringTab').then((m) => ({ default: m.MonitoringTab }))
);
const LazyGlobalSettingsTab = lazyWithRetry(() =>
  import('./admin/GlobalSettingsTab').then((m) => ({ default: m.GlobalSettingsTab }))
);

const AdminTabSkeleton: React.FC = () => (
  <div className="space-y-4 atelier-section-enter" aria-busy="true" aria-label="جاري تحميل البيانات">
    <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
      {[1, 2, 3, 4].map((k) => (
        <div
          key={k}
          className={`atelier-stagger-${k} h-28 rounded-2xl bg-[#1B2B34] border border-[#345E67] atelier-luxe-frame p-4 flex flex-col justify-between`}
        >
          <div className="flex items-center justify-between gap-2">
            <div className="h-3 w-24 rounded-md atelier-shimmer" />
            <div className="h-8 w-8 rounded-xl atelier-shimmer" />
          </div>
          <div className="h-6 w-20 rounded-lg atelier-shimmer" />
          <div className="h-2.5 w-32 rounded-md atelier-shimmer opacity-75" />
        </div>
      ))}
    </div>
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
      <div className="lg:col-span-7 h-72 rounded-2xl bg-[#1B2B34] border border-[#345E67] atelier-luxe-frame p-5 space-y-4">
        <div className="flex items-center justify-between">
          <div className="h-4 w-44 rounded-lg atelier-shimmer" />
          <div className="h-6 w-24 rounded-lg atelier-shimmer" />
        </div>
        <div className="h-44 rounded-xl atelier-shimmer opacity-80" />
      </div>
      <div className="lg:col-span-5 h-72 rounded-2xl bg-[#1B2B34] border border-[#345E67] atelier-luxe-frame p-5 space-y-3">
        <div className="h-4 w-36 rounded-lg atelier-shimmer" />
        {[1, 2, 3, 4].map((row) => (
          <div key={row} className="h-11 rounded-xl atelier-shimmer opacity-80" />
        ))}
      </div>
    </div>
  </div>
);

interface AdminDashboardProps {
  onBackToApp: () => void;
  onLoginAsUser?: (user: User) => void;
  onStartSimulation?: (
    shop: TailorShop,
    meta?: {
      reason?: string;
      mode?: 'readonly' | 'authorized_support';
      impersonatorName?: string;
      impersonatorRole?: AdminRole;
    }
  ) => void;
}

export const AdminDashboard: React.FC<AdminDashboardProps> = ({ 
  onBackToApp, 
  onLoginAsUser,
  onStartSimulation
}) => {
  const hasStaleUnconfiguredOfflineSession =
    !getAdminBearerToken() && isOfflineAdminSessionActive() && !hasAnyOfflineAdminConfigured();
  if (hasStaleUnconfiguredOfflineSession) {
    clearAdminSession();
    setAdminAuthenticated(false);
  }
  const [isGateUnlocked, setIsGateUnlocked] = useState<boolean>(() =>
    hasStaleUnconfiguredOfflineSession ? false : isPortalGateUnlocked()
  );
  const [isAuthenticated, setIsAuthenticated] = useState<boolean>(() =>
    hasStaleUnconfiguredOfflineSession ? false : isAdminAuthenticated()
  );
  const [roleToUpdatePassword, setRoleToUpdatePassword] = useState<'SUPER_ADMIN' | 'ADMIN' | 'STAFF'>('SUPER_ADMIN');
  const [roleFactorToUpdate, setRoleFactorToUpdate] = useState<'password' | 'pin' | 'mfaKey'>('password');
  const [newRoleFactorValue, setNewRoleFactorValue] = useState<string>('');
  const [confirmRoleFactorValue, setConfirmRoleFactorValue] = useState<string>('');
  const [roleFactorSuccess, setRoleFactorSuccess] = useState<string>('');
  const [roleFactorError, setRoleFactorError] = useState<string>('');

  // Master Portal Gate password update state (SUPER_ADMIN only)
  const [currentMasterGatePassInput, setCurrentMasterGatePassInput] = useState<string>('');
  const [newMasterGatePassInput, setNewMasterGatePassInput] = useState<string>('');
  const [confirmMasterGatePassInput, setConfirmMasterGatePassInput] = useState<string>('');
  const [masterGateUpdateSuccess, setMasterGateUpdateSuccess] = useState<string>('');
  const [masterGateUpdateError, setMasterGateUpdateError] = useState<string>('');

  // Simple Pre-Gate Passcode (hides Admin RBAC distribution from workshop customers)
  const [portalPasscodeInput, setPortalPasscodeInput] = useState<string>('');
  const [portalPassUpdateSuccess, setPortalPassUpdateSuccess] = useState<string>('');
  const [portalPassUpdateError, setPortalPassUpdateError] = useState<string>('');
  const [hasCustomPortalPasscode, setHasCustomPortalPasscode] = useState<boolean>(false);

  // Logs filtering state
  const [logSearchQuery, setLogSearchQuery] = useState<string>('');
  const [logActionFilter, setLogActionFilter] = useState<string>('all');

  const [activeTab, setActiveTab] = useState<AdminTab>('dashboard');
  const [isSidebarOpenMobile, setIsSidebarOpenMobile] = useState<boolean>(false);
  const [globalSearch, setGlobalSearch] = useState<string>('');
  const [isGlobalSearchActive, setIsGlobalSearchActive] = useState<boolean>(false);
  const [isMobileSearchOpen, setIsMobileSearchOpen] = useState<boolean>(false);
  const [isCommandPaletteOpen, setIsCommandPaletteOpen] = useState<boolean>(false);
  const [collapsedNavGroups, setCollapsedNavGroups] = useState<Partial<Record<AdminNavGroupId, boolean>>>(() => {
    try {
      const saved = localStorage.getItem('ghurza_admin_collapsed_groups_v1');
      if (saved) return JSON.parse(saved);
    } catch {
      // ignore storage failure
    }
    return {};
  });

  const toggleNavGroup = (groupId: AdminNavGroupId) => {
    setCollapsedNavGroups((prev) => {
      const next = { ...prev, [groupId]: !prev[groupId] };
      try {
        localStorage.setItem('ghurza_admin_collapsed_groups_v1', JSON.stringify(next));
      } catch {
        // ignore storage failure
      }
      return next;
    });
  };

  const [shops, setShops] = useState<TailorShop[]>(() => getAdminShops());
  const [registeredAccounts, setRegisteredAccounts] = useState<RegisteredAccount[]>(() => getRegisteredAccounts());
  const [adminActionLogs, setAdminActionLogs] = useState<AdminActionLog[]>(() => getAdminActionLogs());
  const [announcement, setAnnouncement] = useState<PlatformAnnouncement | null>(() => getPlatformAnnouncement());

  const [shopSearchQuery, setShopSearchQuery] = useState<string>('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'expiring' | 'expired' | 'suspended' | 'trial'>('all');
  const [shopCityFilter, setShopCityFilter] = useState<string>('all');
  const [shopSortBy, setShopSortBy] = useState<'default' | 'days_asc' | 'days_desc' | 'orders_desc' | 'revenue_desc' | 'name'>('default');
  const [selectedShopIds, setSelectedShopIds] = useState<string[]>([]);
  const backupFileInputRef = useRef<HTMLInputElement | null>(null);

  const [subSearchQuery, setSubSearchQuery] = useState<string>('');
  const [subStatusFilter, setSubStatusFilter] = useState<'all' | 'active' | 'expiring' | 'expired' | 'trial'>('all');
  const [subPlanFilter, setSubPlanFilter] = useState<string>('all');
  const [customDaysModalShop, setCustomDaysModalShop] = useState<TailorShop | null>(null);
  const [customDaysMode, setCustomDaysMode] = useState<'days' | 'date'>('days');
  const [customDaysInput, setCustomDaysInput] = useState<string>('30');
  const [customDateInput, setCustomDateInput] = useState<string>('');
  const [customDaysError, setCustomDaysError] = useState<string>('');
  const [planModalShop, setPlanModalShop] = useState<TailorShop | null>(null);
  const [selectedNewPlanId, setSelectedNewPlanId] = useState<SubscriptionPlanId>('monthly');

  const [userSearchQuery, setUserSearchQuery] = useState<string>('');
  const [userRoleFilter, setUserRoleFilter] = useState<string>('all');
  const [userShopFilter, setUserShopFilter] = useState<string>('all');
  const [editingAccountPassword, setEditingAccountPassword] = useState<{ id: string; name: string; username: string } | null>(null);
  const [newUserPassword, setNewUserPassword] = useState<string>('');
  const [isUpdatingUserPassword, setIsUpdatingUserPassword] = useState<boolean>(false);
  const [isCreateUserModalOpen, setIsCreateUserModalOpen] = useState(false);
  const [newUserName, setNewUserName] = useState('');
  const [newUserUsername, setNewUserUsername] = useState('');
  const [newUserEmail, setNewUserEmail] = useState('');
  const [newUserPhone, setNewUserPhone] = useState('');
  const [newUserRole, setNewUserRole] = useState<'owner' | 'tailor' | 'receptionist'>('tailor');
  const [newUserShopId, setNewUserShopId] = useState('');
  const [isCreatingUser, setIsCreatingUser] = useState(false);

  // Central Orders & Inventory & Alerts filters
  const [orderSearchQuery, setOrderSearchQuery] = useState<string>('');
  const [orderWorkshopFilter, setOrderWorkshopFilter] = useState<string>('all');
  const [orderStatusFilter, setOrderStatusFilter] = useState<string>('all');

  const [inventorySearchQuery, setInventorySearchQuery] = useState<string>('');
  const [inventoryWorkshopFilter, setInventoryWorkshopFilter] = useState<string>('all');
  const [inventoryStockFilter, setInventoryStockFilter] = useState<'all' | 'low' | 'healthy'>('all');

  const deferredGlobalSearch = useDeferredValue(globalSearch);
  const deferredShopSearchQuery = useDeferredValue(shopSearchQuery);
  const deferredSubSearchQuery = useDeferredValue(subSearchQuery);
  const deferredUserSearchQuery = useDeferredValue(userSearchQuery);
  const deferredOrderSearchQuery = useDeferredValue(orderSearchQuery);
  const deferredInventorySearchQuery = useDeferredValue(inventorySearchQuery);

  const [alertSeverityFilter, setAlertSeverityFilter] = useState<'all' | 'high' | 'medium' | 'info'>('all');

  const [announcementTitle, setAnnouncementTitle] = useState('');
  const [announcementMsg, setAnnouncementMsg] = useState('');
  const [announcementType, setAnnouncementType] = useState<'info' | 'warning' | 'success'>('info');
  const [isAnnouncementActive, setIsAnnouncementActive] = useState(false);

  const [newAdminPin, setNewAdminPin] = useState<string>('');
  const [confirmAdminPin, setConfirmAdminPin] = useState<string>('');
  const [newMasterKey, setNewMasterKey] = useState<string>('');

  const [inactivityMinutes, setInactivityMinutes] = useState<number>(() => Math.round(getAdminInactivityLimitMs() / 60000));
  const [inactivitySaveSuccess, setInactivitySaveSuccess] = useState<string>('');

  // RBAC and Sensitive Actions state
  const [adminSession, setAdminSession] = useState<AdminSession | null>(() =>
    hasStaleUnconfiguredOfflineSession ? null : getVerifiedAdminSession()
  );

  // Granular 16-permission RBAC helper bound directly to active adminSession + memory verifier
  const hasActiveAdminPermission = (perm: AdminPermission): boolean => {
    if (adminSession) {
      if (adminSession.role === 'SUPER_ADMIN') return true;
      return adminSession.permissions?.includes(perm) ?? false;
    }
    return hasAdminPermission(perm);
  };

  // Strict RBAC route guard: ensure activeTab is always permitted for current session
  useEffect(() => {
    if (!adminSession) return;
    const authorized = resolveAuthorizedAdminTab(activeTab, hasActiveAdminPermission);
    if (authorized !== activeTab) {
      setActiveTab(authorized);
    }
  }, [activeTab, adminSession]);
  const [adminAccountsList, setAdminAccountsList] = useState<AdminAccount[]>(() => getAdminAccounts());
  const [isSensitiveModalOpen, setIsSensitiveModalOpen] = useState<boolean>(false);
  const [sensitiveActionRequest, setSensitiveActionRequest] = useState<SensitiveActionRequest | null>(null);
  const [pendingSensitiveCallback, setPendingSensitiveCallback] = useState<(() => void | Promise<void>) | null>(null);

  // Create / Edit admin account modal state
  const [isNewAdminModalOpen, setIsNewAdminModalOpen] = useState<boolean>(false);
  const [editingAdminAccount, setEditingAdminAccount] = useState<AdminAccount | null>(null);
  const [newAdminName, setNewAdminName] = useState<string>('');
  const [newAdminUsername, setNewAdminUsername] = useState<string>('');
  const [newAdminEmail, setNewAdminEmail] = useState<string>('');
  const [newAdminPhone, setNewAdminPhone] = useState<string>('');
  const [newAdminRole, setNewAdminRole] = useState<AdminRole>('STAFF');
  const [newAdminPermissions, setNewAdminPermissions] = useState<AdminPermission[]>(ROLE_DEFAULT_PERMISSIONS.STAFF);
  const [newAdminCustomPassword, setNewAdminCustomPassword] = useState<string>('');
  const [clearCustomPassword, setClearCustomPassword] = useState<boolean>(false);
  const [isSavingAdminAccount, setIsSavingAdminAccount] = useState<boolean>(false);

  // Granular 16-permission RBAC helpers derived from current active admin session
  const checkSessionPerm = (perm: AdminPermission): boolean => {
    if (!adminSession) return false;
    if (adminSession.role === 'SUPER_ADMIN') return true;
    return adminSession.permissions?.includes(perm) ?? false;
  };
  const canViewWorkshops = checkSessionPerm('VIEW_WORKSHOPS');
  const canEditWorkshops = checkSessionPerm('EDIT_WORKSHOPS');
  const canDeleteWorkshops = checkSessionPerm('DELETE_WORKSHOPS');
  const canManageShopFeatures = checkSessionPerm('MANAGE_SHOP_FEATURES');
  const canManageProductTypes = checkSessionPerm('MANAGE_PRODUCT_TYPES');
  const canSimulateWorkshop = checkSessionPerm('SIMULATE_WORKSHOP');
  const canViewUsers = checkSessionPerm('VIEW_USERS');
  const canEditUsers = checkSessionPerm('EDIT_USERS');
  const canManageSubscriptions = checkSessionPerm('MANAGE_SUBSCRIPTIONS');
  const canViewOrders = checkSessionPerm('VIEW_ORDERS');
  const canManageAnnouncements = checkSessionPerm('MANAGE_ANNOUNCEMENTS');
  const canManageSettings = checkSessionPerm('MANAGE_SETTINGS');
  const canViewLogs = checkSessionPerm('VIEW_LOGS');
  const canExportBackups = checkSessionPerm('EXPORT_BACKUPS');
  const canManageAdmins = checkSessionPerm('MANAGE_ADMINS');
  const canPurgePlatform = checkSessionPerm('PURGE_PLATFORM');
  const canArchiveWorkshops = checkSessionPerm('ARCHIVE_WORKSHOPS');
  const canManageFinance = checkSessionPerm('MANAGE_FINANCE');
  const canManageSupport = checkSessionPerm('MANAGE_SUPPORT');
  const canViewMonitoring = checkSessionPerm('VIEW_MONITORING');

  // Enterprise Control Center server-backed state
  const [platformPlans, setPlatformPlans] = useState<PlatformPlanConfig[]>([]);
  const [financeLedger, setFinanceLedger] = useState<FinanceLedgerEntry[]>([]);
  const [supportTickets, setSupportTickets] = useState<SupportTicket[]>([]);
  const [selectedSupportTicketId, setSelectedSupportTicketId] = useState<string | null>(null);
  const [monitoringSnapshot, setMonitoringSnapshot] = useState<SystemMonitoringSnapshot | null>(null);
  const [globalPlatformSettings, setGlobalPlatformSettings] = useState<GlobalPlatformSettings>(() =>
    loadCachedGlobalPlatformSettings()
  );
  const [globalSettingsSource, setGlobalSettingsSource] = useState<'server' | 'local'>('local');
  const [alertTriageMap, setAlertTriageMap] = useState<Record<string, AlertTriageRecord>>({});
  const [isLoadingEnterpriseModule, setIsLoadingEnterpriseModule] = useState<boolean>(false);

  // Audited Impersonation (Simulation) authorization modal state
  const [simModalShop, setSimModalShop] = useState<TailorShop | null>(null);
  const [simReasonInput, setSimReasonInput] = useState<string>('');
  const [simModeInput, setSimModeInput] = useState<'readonly' | 'authorized_support'>('readonly');
  const [isStartingSim, setIsStartingSim] = useState<boolean>(false);

  // Subscription change reason state
  const [subscriptionActionReason, setSubscriptionActionReason] = useState<string>('');

  // Optional 2FA PIN status (OFF by default for frictionless login)
  const [pinRequired, setPinRequired] = useState<boolean>(() => isAdminPinRequired());
  const [hasPinConfigured, setHasPinConfigured] = useState<boolean>(false);
  const [isTogglingPinRequired, setIsTogglingPinRequired] = useState<boolean>(false);

  // Cloud Vault & Secrets status state
  const [firebaseUser, setFirebaseUser] = useState<FirebaseUser | null>(() => auth.currentUser);
  const [isVaultSyncing, setIsVaultSyncing] = useState<boolean>(false);
  const [envSecurityStatus, setEnvSecurityStatus] = useState<{
    envMasterPasswordSet: boolean;
    envGatePasscodeSet?: boolean;
    envSecurityPinSet: boolean;
    envMfaKeySet: boolean;
  }>({ envMasterPasswordSet: false, envGatePasscodeSet: false, envSecurityPinSet: false, envMfaKeySet: false });
  const [securityOverview, setSecurityOverview] = useState<ServerSecurityOverview | null>(null);
  const [isLoadingSecurityOverview, setIsLoadingSecurityOverview] = useState<boolean>(false);
  const [isSavingSecurityPolicy, setIsSavingSecurityPolicy] = useState<boolean>(false);
  const [isRevokingSessions, setIsRevokingSessions] = useState<boolean>(false);
  const [passkeysList, setPasskeysList] = useState<AdminPasskeySummary[]>([]);
  const [recoveryCodesCount, setRecoveryCodesCount] = useState<number>(0);
  const [hasRecoveryCodes, setHasRecoveryCodes] = useState<boolean>(false);
  const [latestRecoveryCodes, setLatestRecoveryCodes] = useState<string[]>([]);
  const [isBusyPasskey, setIsBusyPasskey] = useState<boolean>(false);
  const [isRegeneratingRecovery, setIsRegeneratingRecovery] = useState<boolean>(false);
  const [isUnlockingWithBiometric, setIsUnlockingWithBiometric] = useState<boolean>(false);
  const [stressDataVersion, setStressDataVersion] = useState<number>(0);
  const cloudPushTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const globalSearchContainerRef = useRef<HTMLDivElement | null>(null);
  const isAdminCloudAuthorized = isAdminGoogleUser(firebaseUser);

  useEffect(() => {
    if (!isGlobalSearchActive) return;
    const handlePointerDown = (e: MouseEvent | TouchEvent) => {
      if (
        globalSearchContainerRef.current &&
        !globalSearchContainerRef.current.contains(e.target as Node)
      ) {
        setIsGlobalSearchActive(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setIsGlobalSearchActive(false);
    };
    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('touchstart', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('touchstart', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [isGlobalSearchActive]);

  const scheduleCloudVaultPush = (delayMs = 900) => {
    if (cloudPushTimerRef.current) clearTimeout(cloudPushTimerRef.current);
    cloudPushTimerRef.current = setTimeout(() => {
      if (!isAdminGoogleUser(auth.currentUser)) return;
      syncAdminVaultWithCloud('push').catch(() => {});
    }, delayMs);
  };

  useEffect(() => {
    ensureStressWorkshopSeededOnce();
    setShops(getAdminShops());
    setIsGateUnlocked(isPortalGateUnlocked());
    setIsAuthenticated(isAdminAuthenticated());
    setAdminSession(getVerifiedAdminSession());
    const unsubAuth = subscribeToFirebaseAuth(setFirebaseUser);
    fetchAdminBootstrapStatus().then((st) => {
      setEnvSecurityStatus({
        envMasterPasswordSet: st.envMasterPasswordSet,
        envGatePasscodeSet: st.envGatePasscodeSet,
        envSecurityPinSet: st.envSecurityPinSet,
        envMfaKeySet: st.envMfaKeySet,
      });
      setHasCustomPortalPasscode(st.hasCustomPortalPasscode);
      setPinRequired(st.pinRequired);
      setHasPinConfigured(st.hasPinConfigured);
    });
    return () => {
      unsubAuth();
      if (cloudPushTimerRef.current) clearTimeout(cloudPushTimerRef.current);
    };
  }, []);

  useEffect(() => {
    if (!isAuthenticated || !isGateUnlocked || !adminSession?.token) return;
    let active = true;
    const hydrateFromServer = async () => {
      if (!getAdminBearerToken() && isAdminGoogleUser(auth.currentUser)) {
        const bridged = await tryBridgeServerAdminSessionFromFirebase();
        if (active && bridged.bridged && bridged.session) {
          setAdminSession(bridged.session);
        }
      }
      await Promise.allSettled([
        hasAdminPermission('VIEW_LOGS')
          ? fetchServerAdminAuditLogs().then((serverLogs) => {
              if (active && serverLogs) setAdminActionLogs(serverLogs);
            })
          : Promise.resolve(),
        hasAdminPermission('VIEW_WORKSHOPS')
          ? fetchAdminShopsFromServer().then((serverShops) => {
              if (active && serverShops) setShops(serverShops);
            })
          : Promise.resolve(),
        hasAdminPermission('VIEW_USERS')
          ? fetchWorkshopUsersFromServer('all').then((serverUsers) => {
              if (active && serverUsers) {
                persistRegisteredAccounts(serverUsers);
                setRegisteredAccounts(serverUsers);
              }
            })
          : Promise.resolve(),
        fetchAdminAccountsFromServer().then((serverAdmins) => {
          if (active && serverAdmins) setAdminAccountsList(serverAdmins);
        }),
        fetchPlatformAnnouncementFromServer().then((serverAnn) => {
          if (active && serverAnn) setAnnouncement(serverAnn);
        }),
        fetchAdminSecurityOverview().then((secRes) => {
          if (active && secRes.success && secRes.data) {
            setSecurityOverview(secRes.data);
            setHasCustomPortalPasscode(secRes.data.controls.hasCustomPortalPasscode);
            setPinRequired(secRes.data.controls.pinRequired);
            setHasPinConfigured(secRes.data.controls.hasPinConfigured);
          }
        }),
        adminSession.role === 'SUPER_ADMIN'
          ? fetchAdminPasskeysOverview().then((pkInfo) => {
              if (active) {
                setPasskeysList(pkInfo.passkeys);
                setRecoveryCodesCount(pkInfo.recoveryCodesCount);
                setHasRecoveryCodes(pkInfo.hasRecoveryCodes);
              }
            })
          : Promise.resolve(),
        fetchPlatformPlansApi().then((r) => {
          if (active && r.success && r.data) setPlatformPlans(r.data);
        }),
        hasAdminPermission('MANAGE_FINANCE') || hasAdminPermission('MANAGE_SUBSCRIPTIONS')
          ? fetchFinanceLedgerApi().then((r) => {
              if (active && r.success && r.data) setFinanceLedger(r.data);
            })
          : Promise.resolve(),
        hasAdminPermission('MANAGE_SUPPORT') || hasAdminPermission('VIEW_WORKSHOPS')
          ? fetchSupportTicketsApi().then((r) => {
              if (active && r.success && r.data) setSupportTickets(r.data);
            })
          : Promise.resolve(),
        hasAdminPermission('VIEW_MONITORING')
          ? fetchMonitoringSnapshotApi().then((r) => {
              if (active && r.success && r.data) setMonitoringSnapshot(r.data);
            })
          : Promise.resolve(),
        fetchGlobalPlatformSettingsApi().then((r) => {
          if (active && r.success && r.data) {
            setGlobalPlatformSettings(r.data);
            setGlobalSettingsSource('server');
          }
        }),
        fetchAlertTriageMapApi().then((r) => {
          if (active && r.success && r.data) setAlertTriageMap(r.data);
        })
      ]);
      if (isAdminGoogleUser(auth.currentUser)) {
        try {
          const [syncRes, authSyncRes] = await Promise.all([
            syncAdminVaultWithCloud('auto'),
            pullAdminAuthFromCloud().catch(() => null)
          ]);
          if (active && authSyncRes?.pulled && adminSession.role === 'SUPER_ADMIN') {
            const pkInfo = await fetchAdminPasskeysOverview();
            if (active) {
              setPasskeysList(pkInfo.passkeys);
              setRecoveryCodesCount(pkInfo.recoveryCodesCount);
              setHasRecoveryCodes(pkInfo.hasRecoveryCodes);
            }
          }
          if (active && syncRes.success) {
            if (syncRes.restoredShops > 0 && hasAdminPermission('VIEW_WORKSHOPS')) {
              const refreshedShops = await fetchAdminShopsFromServer();
              if (active && refreshedShops) setShops(refreshedShops);
            }
            if (syncRes.restoredUsers > 0 && hasAdminPermission('VIEW_USERS')) {
              const refreshedUsers = await fetchWorkshopUsersFromServer('all');
              if (active && refreshedUsers) {
                persistRegisteredAccounts(refreshedUsers);
                setRegisteredAccounts(refreshedUsers);
              }
            }
          }
        } catch {
          // non-fatal cloud sync fallback
        }
      }
    };
    void hydrateFromServer();
    return () => {
      active = false;
    };
  }, [isAuthenticated, isGateUnlocked, adminSession?.token, firebaseUser?.uid]);

  const ensureAdminServerSessionBridged = useCallback(async (): Promise<boolean> => {
    if (getAdminBearerToken()) return true;
    if (!isAdminGoogleUser(auth.currentUser)) return false;
    try {
      const bridged = await tryBridgeServerAdminSessionFromFirebase();
      if (bridged.bridged && bridged.session) {
        setAdminSession(bridged.session);
        return true;
      }
    } catch {
      // non-fatal bridge failure
    }
    return Boolean(getAdminBearerToken());
  }, []);

  useEffect(() => {
    if (!isAuthenticated || !isGateUnlocked) return;
    const isEnterpriseTab =
      activeTab === 'global_settings' ||
      activeTab === 'monitoring' ||
      activeTab === 'finance' ||
      activeTab === 'support';
    if (!isEnterpriseTab) return;

    const needsHydration =
      (activeTab === 'global_settings' && globalSettingsSource !== 'server') ||
      (activeTab === 'monitoring' && !monitoringSnapshot) ||
      (activeTab === 'finance' && financeLedger.length === 0 && platformPlans.length === 0) ||
      (activeTab === 'support' && supportTickets.length === 0);

    if (!needsHydration) return;

    let active = true;
    const hydrateTab = async () => {
      setIsLoadingEnterpriseModule(true);
      try {
        const hasToken = await ensureAdminServerSessionBridged();
        if (!active || !hasToken) return;

        if (activeTab === 'global_settings') {
          const r = await fetchGlobalPlatformSettingsApi();
          if (active && r.success && r.data) {
            setGlobalPlatformSettings(r.data);
            setGlobalSettingsSource('server');
          }
        } else if (activeTab === 'monitoring' && hasAdminPermission('VIEW_MONITORING')) {
          const r = await fetchMonitoringSnapshotApi();
          if (active && r.success && r.data) {
            setMonitoringSnapshot(r.data);
          }
        } else if (
          activeTab === 'finance' &&
          (hasAdminPermission('MANAGE_FINANCE') || hasAdminPermission('MANAGE_SUBSCRIPTIONS'))
        ) {
          const [ledRes, plRes] = await Promise.all([
            fetchFinanceLedgerApi(),
            fetchPlatformPlansApi(),
          ]);
          if (active && ledRes.success && ledRes.data) setFinanceLedger(ledRes.data);
          if (active && plRes.success && plRes.data) setPlatformPlans(plRes.data);
        } else if (
          activeTab === 'support' &&
          (hasAdminPermission('MANAGE_SUPPORT') || hasAdminPermission('VIEW_WORKSHOPS'))
        ) {
          const r = await fetchSupportTicketsApi();
          if (active && r.success && r.data) setSupportTickets(r.data);
        }
      } finally {
        if (active) setIsLoadingEnterpriseModule(false);
      }
    };

    void hydrateTab();
    return () => {
      active = false;
    };
  }, [
    activeTab,
    isAuthenticated,
    isGateUnlocked,
    globalSettingsSource,
    monitoringSnapshot,
    financeLedger.length,
    platformPlans.length,
    supportTickets.length,
    ensureAdminServerSessionBridged,
  ]);

  const executeSensitiveAction = (req: SensitiveActionRequest, callback: () => void | Promise<void>) => {
    setSensitiveActionRequest(req);
    setPendingSensitiveCallback(() => callback);
    setIsSensitiveModalOpen(true);
  };

  // Session Inactivity & Auto-Lock State (15 minutes default)
  const [isSessionAutoLocked, setIsSessionAutoLocked] = useState<boolean>(false);
  const [lockScreenPinInput, setLockScreenPinInput] = useState<string>('');
  const [lockScreenShowPin, setLockScreenShowPin] = useState<boolean>(false);
  const [lockScreenPasswordInput, setLockScreenPasswordInput] = useState<string>('');
  const [lockScreenShowPassword, setLockScreenShowPassword] = useState<boolean>(false);
  const [lockScreenMode, setLockScreenMode] = useState<'password' | 'pin'>(() =>
    isAdminPinRequired() ? 'pin' : 'password'
  );
  const [lockScreenError, setLockScreenError] = useState<string>('');
  const [lockScreenLockoutSec, setLockScreenLockoutSec] = useState<number>(0);
  const lastActivityRef = React.useRef<number>(Date.now());

  // Inactivity watchdog for automatic session lock (15 minutes)
  useEffect(() => {
    if (!isAuthenticated || !adminSession) return;

    const handleUserActivity = () => {
      if (!isSessionAutoLocked) {
        lastActivityRef.current = Date.now();
      }
    };

    const events = ['mousemove', 'mousedown', 'keydown', 'touchstart', 'scroll', 'click'];
    events.forEach(evt => window.addEventListener(evt, handleUserActivity, { passive: true }));

    const checkInterval = setInterval(() => {
      if (isSessionAutoLocked || !isAuthenticated || !adminSession) return;
      const limitMs = getAdminInactivityLimitMs();
      if (limitMs <= 0) return;
      const idleTime = Date.now() - lastActivityRef.current;
      if (idleTime >= limitMs) {
        setIsSessionAutoLocked(true);
        setLockScreenPinInput('');
        setLockScreenPasswordInput('');
        setLockScreenMode(pinRequired ? 'pin' : 'password');
        setLockScreenError('');
        addSecurityLog({
          id: generateSecureId('sec-idle', 4),
          timestamp: new Date().toLocaleTimeString('ar-SA', { hour: '2-digit', minute: '2-digit', second: '2-digit' }) + ' - ' + new Date().toISOString().slice(0, 10),
          type: 'lockout',
          identifier: adminSession.role,
          ipOrDevice: 'مراقب الخمول التلقائي',
          details: 'تم قفل الجلسة الإدارية تلقائياً بعد انتهاء مهلة الخمول المحددة.'
        });
      }
    }, 4000);

    return () => {
      events.forEach(evt => window.removeEventListener(evt, handleUserActivity));
      clearInterval(checkInterval);
    };
  }, [isAuthenticated, adminSession, isSessionAutoLocked, pinRequired]);

  // Handle countdown if lock screen is rate limited
  useEffect(() => {
    if (lockScreenLockoutSec <= 0) return;
    const timer = setInterval(() => {
      setLockScreenLockoutSec(prev => {
        if (prev <= 1) {
          setLockScreenError('');
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(timer);
  }, [lockScreenLockoutSec]);

  const handleUnlockLockScreen = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    setLockScreenError('');

    if (lockScreenLockoutSec > 0) {
      setLockScreenError(`شاشة القفل معلقة مؤقتاً للأمان. يرجى الانتظار ${lockScreenLockoutSec} ثانية.`);
      return;
    }

    const targetRole = (adminSession?.role && adminSession.role !== 'WORKSHOP') ? adminSession.role : 'SUPER_ADMIN';
    const usePin = pinRequired && lockScreenMode === 'pin';

    if (usePin) {
      const cleanPin = lockScreenPinInput.trim();
      if (!cleanPin) {
        setLockScreenError('يرجى إدخال رمز PIN الأمان لإلغاء القفل.');
        return;
      }
      const res = await verifyAdminPinOnServer(cleanPin);
      if (res.success) {
        lastActivityRef.current = Date.now();
        setIsSessionAutoLocked(false);
        setLockScreenPinInput('');
        setLockScreenPasswordInput('');
        setLockScreenError('');
        showToast('تم فك قفل الجلسة واستئناف العمل بنجاح');
        addSecurityLog({
          id: generateSecureId('sec-unlock', 4),
          timestamp: new Date().toLocaleTimeString('ar-SA', { hour: '2-digit', minute: '2-digit', second: '2-digit' }) + ' - ' + new Date().toISOString().slice(0, 10),
          type: 'admin_success',
          identifier: targetRole,
          ipOrDevice: 'شاشة فك القفل التلقائي',
          details: 'تم إلغاء قفل الجلسة بنجاح عبر رمز PIN الأمان واستئناف العمل.'
        });
      } else {
        if (res.isLocked) {
          setLockScreenLockoutSec(res.remainingSeconds || 60);
          setLockScreenError('تم استنفاد المحاولات. تم تعليق شاشة القفل مؤقتاً.');
        } else if (typeof res.remainingAttempts === 'number') {
          setLockScreenError(`رمز PIN غير صحيح. متبقي لديك (${res.remainingAttempts}) محاولات.`);
        } else {
          setLockScreenError(res.error || 'رمز PIN غير صحيح.');
        }
        addSecurityLog({
          id: generateSecureId('sec-unlock-fail', 4),
          timestamp: new Date().toLocaleTimeString('ar-SA', { hour: '2-digit', minute: '2-digit', second: '2-digit' }) + ' - ' + new Date().toISOString().slice(0, 10),
          type: 'admin_failed',
          identifier: `LOCK_${targetRole}`,
          ipOrDevice: 'شاشة فك القفل',
          details: 'محاولة خاطئة لإدخال رمز PIN لفك قفل الجلسة.'
        });
      }
      return;
    }

    // Unified single-step password unlock
    const cleanPass = lockScreenPasswordInput.trim();
    if (!cleanPass) {
      setLockScreenError('يرجى إدخال كلمة المرور الإدارية لإلغاء القفل.');
      return;
    }
    const res = await loginAdminUnifiedOnServer({
      password: cleanPass,
      role: targetRole,
      adminId: adminSession?.admin?.id,
      username: adminSession?.admin?.username,
      pin: pinRequired && lockScreenPinInput.trim() ? lockScreenPinInput.trim() : undefined
    });
    if (res.success) {
      lastActivityRef.current = Date.now();
      const refreshedSession = getVerifiedAdminSession();
      if (refreshedSession) setAdminSession(refreshedSession);
      setIsSessionAutoLocked(false);
      setLockScreenPasswordInput('');
      setLockScreenPinInput('');
      setLockScreenError('');
      showToast('تم فك قفل الجلسة واستئناف العمل بنجاح');
      addSecurityLog({
        id: generateSecureId('sec-unlock', 4),
        timestamp: new Date().toLocaleTimeString('ar-SA', { hour: '2-digit', minute: '2-digit', second: '2-digit' }) + ' - ' + new Date().toISOString().slice(0, 10),
        type: 'admin_success',
        identifier: targetRole,
        ipOrDevice: 'شاشة فك القفل التلقائي',
        details: 'تم إلغاء قفل الجلسة بنجاح عبر كلمة المرور الإدارية الموحدة.'
      });
    } else {
      if (res.isLocked) {
        setLockScreenLockoutSec(res.remainingSeconds || 60);
        setLockScreenError('تم استنفاد المحاولات. تم تعليق شاشة القفل مؤقتاً.');
      } else if (typeof res.remainingAttempts === 'number') {
        setLockScreenError(`كلمة المرور غير صحيحة. متبقي لديك (${res.remainingAttempts}) محاولات.`);
      } else {
        setLockScreenError(res.error || 'كلمة المرور غير صحيحة.');
      }
      addSecurityLog({
        id: generateSecureId('sec-unlock-fail', 4),
        timestamp: new Date().toLocaleTimeString('ar-SA', { hour: '2-digit', minute: '2-digit', second: '2-digit' }) + ' - ' + new Date().toISOString().slice(0, 10),
        type: 'admin_failed',
        identifier: `LOCK_${targetRole}`,
        ipOrDevice: 'شاشة فك القفل',
        details: 'محاولة خاطئة لإدخال كلمة المرور لفك قفل الجلسة.'
      });
    }
  };

  const handleUnlockWithBiometric = async () => {
    setLockScreenError('');
    if (lockScreenLockoutSec > 0) {
      setLockScreenError(`شاشة القفل معلقة مؤقتاً للأمان. يرجى الانتظار ${lockScreenLockoutSec} ثانية.`);
      return;
    }
    setIsUnlockingWithBiometric(true);
    try {
      const res = await loginAdminBiometricOnServer();
      if (res.success) {
        lastActivityRef.current = Date.now();
        const refreshedSession = getVerifiedAdminSession();
        if (refreshedSession) setAdminSession(refreshedSession);
        setIsSessionAutoLocked(false);
        setLockScreenPasswordInput('');
        setLockScreenPinInput('');
        setLockScreenError('');
        showToast('تم فك قفل الجلسة بالبصمة واستئناف العمل بنجاح');
        addSecurityLog({
          id: generateSecureId('sec-unlock-bio', 4),
          timestamp: new Date().toLocaleTimeString('ar-SA', { hour: '2-digit', minute: '2-digit', second: '2-digit' }) + ' - ' + new Date().toISOString().slice(0, 10),
          type: 'admin_success',
          identifier: res.role || 'SUPER_ADMIN',
          ipOrDevice: 'شاشة فك القفل بالبصمة',
          details: 'تم إلغاء قفل الجلسة بنجاح عبر التحقق البيومتري (Passkey).'
        });
      } else {
        if (res.isLocked) {
          setLockScreenLockoutSec(res.remainingSeconds || 60);
        }
        setLockScreenError(res.error || 'تعذر التحقق بالبصمة. يمكنك استخدام كلمة المرور أو PIN.');
      }
    } finally {
      setIsUnlockingWithBiometric(false);
    }
  };

  const handleManualLockSession = () => {
    setIsSessionAutoLocked(true);
    setLockScreenPinInput('');
    setLockScreenPasswordInput('');
    setLockScreenMode(pinRequired ? 'pin' : 'password');
    setLockScreenError('');
    showToast('تم قفل الجلسة الإدارية للأمان');
  };

  const handleUpdateInactivityMinutes = (mins: number) => {
    setAdminInactivityMinutes(mins);
    setInactivityMinutes(mins);
    lastActivityRef.current = Date.now();
    const label = mins <= 0 ? 'تم إيقاف قفل الخمول التلقائي بنجاح' : `تم تحديث مهلة قفل الخمول إلى ${mins} دقيقة بنجاح`;
    setInactivitySaveSuccess(label);
    setTimeout(() => setInactivitySaveSuccess(''), 3000);
    showToast(label);
  };

  const handleSwitchRole = () => {
    void logoutAdminOnServer();
    clearAdminSession();
    setAdminSession(null);
    setIsAuthenticated(false);
  };

  const handleAdminLogout = () => {
    void logoutAdminOnServer();
    clearAdminSession();
    setAdminAuthenticated(false);
    setAdminSession(null);
    setIsAuthenticated(false);
    lockPortalGate();
    setIsGateUnlocked(false);
    onBackToApp();
  };

  const handleBackToMainApp = () => {
    onBackToApp();
  };

  const handleChangeMasterGatePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setMasterGateUpdateSuccess('');
    setMasterGateUpdateError('');

    if (adminSession?.role !== 'SUPER_ADMIN') {
      setMasterGateUpdateError('تغيير كلمة المرور الرئيسية للبوابة مخصص للمدير العام الأعلى فقط.');
      return;
    }

    const minLen = securityOverview?.policy.minPasswordLength || 4;
    if (newMasterGatePassInput.length < minLen) {
      setMasterGateUpdateError(`يجب أن تتكون كلمة المرور الجديدة من ${minLen} خانات على الأقل وفق السياسة الحالية.`);
      return;
    }

    if (newMasterGatePassInput !== confirmMasterGatePassInput) {
      setMasterGateUpdateError('كلمتا المرور الجديدتان غير متطابقتين.');
      return;
    }

    const res = await updateAdminSecurityOnServer({
      currentMasterPassword: currentMasterGatePassInput,
      newMasterPassword: newMasterGatePassInput
    });
    if (!res.success) {
      setMasterGateUpdateError(res.error || 'كلمة المرور الرئيسية الحالية غير صحيحة أو تعذر التحديث.');
      return;
    }

    setMasterGateUpdateSuccess('تم تحديث كلمة المرور الرئيسية لبوابة الإدارة العليا بنجاح.');
    setCurrentMasterGatePassInput('');
    setNewMasterGatePassInput('');
    setConfirmMasterGatePassInput('');
    logAdminAction('تحديث كلمة المرور الرئيسية لبوابة الإدارة العليا', 'بوابة الإدارة العليا', 'تم تحديث الرمز المشفر بنجاح على الخادم');
    void handleRefreshSecurityOverview();
    showToast('تم حفظ كلمة المرور الرئيسية الجديدة لبوابة الإدارة العليا');
  };

  const handleSavePortalPasscode = async (e: React.FormEvent) => {
    e.preventDefault();
    setPortalPassUpdateSuccess('');
    setPortalPassUpdateError('');

    if (adminSession?.role !== 'SUPER_ADMIN') {
      setPortalPassUpdateError('تعيين كلمة المرور المبدئية مخصص للمدير العام الأعلى فقط.');
      return;
    }

    const cleanPortal = portalPasscodeInput.trim();
    if (cleanPortal.length < 4) {
      setPortalPassUpdateError('يجب أن لا تقل كلمة المرور المبدئية البسيطة عن 4 خانات.');
      return;
    }

    const res = await updateAdminSecurityOnServer({ newPortalPasscode: cleanPortal });
    if (!res.success) {
      setPortalPassUpdateError(res.error || 'تعذر حفظ كلمة المرور المبدئية على الخادم.');
      return;
    }

    setHasCustomPortalPasscode(res.hasCustomPortalPasscode ?? true);
    setPortalPasscodeInput('');
    setPortalPassUpdateSuccess('تم تعيين كلمة المرور المبدئية البسيطة لإخفاء شاشة الإدارة عن العملاء بنجاح.');
    logAdminAction('تحديث كلمة المرور المبدئية البسيطة', 'بوابة الوصول المقيّد', 'تفعيل قفل إخفاء توزيعة الإدارة عن العملاء');
    setAdminActionLogs(getAdminActionLogs());
    showToast('تم حفظ الرمز المبدئي البسيط لبوابة الإدارة');
  };

  const handleClearPortalPasscode = async () => {
    setPortalPassUpdateSuccess('');
    setPortalPassUpdateError('');

    if (adminSession?.role !== 'SUPER_ADMIN') {
      setPortalPassUpdateError('تعديل هذا الإعداد مخصص للمدير العام الأعلى فقط.');
      return;
    }

    const res = await updateAdminSecurityOnServer({ clearPortalPasscode: true });
    if (!res.success) {
      setPortalPassUpdateError(res.error || 'تعذر إعادة ربط القفل المبدئي بكلمة المرور الموحدة.');
      return;
    }

    setHasCustomPortalPasscode(false);
    setPortalPassUpdateSuccess('تمت إعادة ربط القفل المبدئي بكلمة المرور الإدارية الموحدة بنجاح.');
    logAdminAction('إعادة ربط القفل المبدئي بالموحدة', 'بوابة الوصول المقيّد', 'إلغاء الرمز المبدئي المنفصل');
    setAdminActionLogs(getAdminActionLogs());
    showToast('تم ربط القفل المبدئي بكلمة المرور الموحدة');
  };

  const handleChangeRoleFactor = async (e: React.FormEvent) => {
    e.preventDefault();
    setRoleFactorSuccess('');
    setRoleFactorError('');

    if (adminSession?.role !== 'SUPER_ADMIN') {
      setRoleFactorError('تحديث طرق التحقق الأمنية مخصص للمدير العام الأعلى فقط.');
      return;
    }

    const clean = newRoleFactorValue.trim();
    if (roleFactorToUpdate === 'pin' && !/^\d{4,8}$/.test(clean)) {
      setRoleFactorError('يجب أن يتكون رمز PIN من 4 إلى 8 أرقام.');
      return;
    }
    if (roleFactorToUpdate !== 'pin' && clean.length < 4) {
      setRoleFactorError('يجب ألا يقل الرمز عن 4 خانات.');
      return;
    }
    if (newRoleFactorValue !== confirmRoleFactorValue) {
      setRoleFactorError('القيمتان غير متطابقتين، يرجى إعادة التأكيد بدقة.');
      return;
    }

    const res = await updateAdminRoleCredsOnServer({
      role: roleToUpdatePassword,
      factor: roleFactorToUpdate,
      value: clean
    });
    if (!res.success) {
      setRoleFactorError(res.error || 'تعذر تحديث طريقة التحقق على الخادم.');
      return;
    }

    const factorAr =
      roleFactorToUpdate === 'password' ? 'كلمة المرور' :
      roleFactorToUpdate === 'pin' ? 'رمز PIN' : 'مفتاح MFA';

    setRoleFactorSuccess(`تم تحديث ${factorAr} لدور (${ROLE_LABELS[roleToUpdatePassword].title}) بنجاح.`);
    setNewRoleFactorValue('');
    setConfirmRoleFactorValue('');
    logAdminAction(`تحديث ${factorAr} لدور إداري`, ROLE_LABELS[roleToUpdatePassword].title, 'تم تشفير وحفظ العامل بنجاح على الخادم');
    showToast(`تم حفظ ${factorAr} لـ (${ROLE_LABELS[roleToUpdatePassword].title})`);
  };

  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [shopToEdit, setShopToEdit] = useState<TailorShop | null>(null);
  const [selectedShopForDetail, setSelectedShopForDetail] = useState<TailorShop | null>(null);
  const [selectedShopForPermissions, setSelectedShopForPermissions] = useState<TailorShop | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = window.setTimeout(() => {
      toastTimerRef.current = null;
      setToastMessage(null);
    }, 3500);
  };

  useEffect(() => {
    return () => {
      if (toastTimerRef.current !== null) {
        window.clearTimeout(toastTimerRef.current);
        toastTimerRef.current = null;
      }
    };
  }, []);

  useEffect(() => {
    const verified = getVerifiedAdminSession();
    setAdminSession(verified);
    setIsAuthenticated(verified !== null);
  }, []);

  useEffect(() => {
    const onGlobalAdminKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        if (!isAuthenticated || !isGateUnlocked || isSessionAutoLocked) return;
        e.preventDefault();
        setIsCommandPaletteOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', onGlobalAdminKey);
    return () => window.removeEventListener('keydown', onGlobalAdminKey);
  }, [isAuthenticated, isGateUnlocked, isSessionAutoLocked]);

  useEffect(() => {
    if (announcement) {
      setAnnouncementTitle(announcement.title);
      setAnnouncementMsg(announcement.message);
      setAnnouncementType(announcement.type);
      setIsAnnouncementActive(announcement.isActive);
    }
  }, [announcement]);

  const handleSaveShop = async (shopData: Omit<TailorShop, 'id'>) => {
    try {
      if (shopToEdit) {
        const updated = updateAdminShop(shopToEdit.id, shopData);
        setShops(updated);
        // Sync owner account if name/username/phone/password were updated
        const allAccs = getRegisteredAccounts();
        const ownerAcc = allAccs.find(a => a.shopId === shopToEdit.id && a.role === 'owner');
        if (ownerAcc) {
          const updatedAccs = updateRegisteredAccount(ownerAcc.id, {
            name: shopData.ownerName || ownerAcc.name,
            username: shopData.username || ownerAcc.username,
            phone: shopData.phone || ownerAcc.phone,
            ...(shopData.tempPassword?.trim() ? { password: shopData.tempPassword.trim() } : {}),
            shopName: shopData.name || ownerAcc.shopName
          });
          setRegisteredAccounts(updatedAccs);
        }
        setShopToEdit(null);
        setAdminActionLogs(getAdminActionLogs());
        scheduleCloudVaultPush();
        showToast('تم تحديث بيانات المشغل بنجاح');
      } else {
        const created = addAdminShop(shopData);
        setShops(getAdminShops());
        if (shopData.username && shopData.tempPassword) {
          const cleanUsername = shopData.username.trim().toLowerCase();
          const serverRes = await createWorkshopUserOnServer({
            name: shopData.ownerName || shopData.name,
            username: cleanUsername,
            email: `${cleanUsername}@tailor.sa`,
            phone: shopData.phone,
            password: shopData.tempPassword.trim(),
            role: 'owner',
            shopId: created.id,
            shopName: created.name
          });
          if (serverRes.success && serverRes.user) {
            const currentAccs = getRegisteredAccounts().filter((a) => a.id !== serverRes.user!.id);
            const nextAccs = [serverRes.user, ...currentAccs];
            persistRegisteredAccounts(nextAccs);
            setRegisteredAccounts(nextAccs);
          } else {
            showToast(serverRes.error || 'تم إنشاء المشغل، لكن تعذر إنشاء حساب المالك على الخادم.');
          }
        }
        setAdminActionLogs(getAdminActionLogs());
        scheduleCloudVaultPush();
        showToast('تمت إضافة المشغل بنجاح');
      }
    } catch (err: any) {
      showToast(err?.message || 'حدث خطأ أثناء حفظ بيانات المشغل');
    }
  };

  const handleUpdateShopProductTypes = (shopId: string, productTypes: ShopProductTypes) => {
    try {
      const updated = updateShopProductTypes(shopId, productTypes);
      setShops(updated);
      const updatedTarget = updated.find(s => s.id === shopId);
      if (updatedTarget && selectedShopForDetail?.id === shopId) {
        setSelectedShopForDetail(updatedTarget);
      }
      setAdminActionLogs(getAdminActionLogs());
      scheduleCloudVaultPush();
      showToast('تم تحديث أنواع التفصيل المتاحة للمشغل بنجاح');
    } catch (err: any) {
      showToast(err?.message || 'تعذر تحديث أنواع التفصيل');
    }
  };

  const requestDeleteShop = (shopId: string, shopName: string) => {
    executeSensitiveAction({
      id: `del-shop-${shopId}`,
      title: `حذف مشغل نهائياً: ${shopName}`,
      description: 'سيتم مسح هذا المشغل وكافة سجلاته وحسابات موظفيه نهائياً من قاعدة البيانات. لا يمكن التراجع عن هذا الإجراء.',
      actionType: 'DELETE_WORKSHOP',
      requiredPermission: 'DELETE_WORKSHOPS',
      severity: 'high',
      requiresPin: true,
      targetName: shopName,
      targetId: shopId,
      confirmText: 'تأكيد الحذف النهائي'
    }, () => {
      const shopAccountsToDelete = registeredAccounts.filter((a) => a.shopId === shopId);
      const updated = deleteAdminShop(shopId);
      setShops(updated);
      if (selectedShopForDetail?.id === shopId) {
        setSelectedShopForDetail(null);
      }
      deleteAdminVaultEntityFromCloud('shop', shopId).catch(() => {});
      shopAccountsToDelete.forEach((acc) => {
        deleteAdminVaultEntityFromCloud('account', acc.id).catch(() => {});
      });
      showToast(`تم حذف المشغل "${shopName}" بنجاح`);
    });
  };

  const requestToggleShopActive = (shopId: string, shopName: string, isCurrentlyActive: boolean) => {
    if (!canEditWorkshops) {
      showToast('محجوب أمنياً: حسابك (مشرف الدعم) يملك صلاحيات الاطلاع فقط ولا يملك تصريح تعديل أو إلغاء تشغيل المشاغل.');
      return;
    }
    executeSensitiveAction({
      id: `toggle-active-${shopId}`,
      title: isCurrentlyActive ? `تعليق وتجميد المشغل: ${shopName}` : `إعادة تنشيط المشغل: ${shopName}`,
      description: isCurrentlyActive 
        ? 'سيتم تجميد حساب المشغل وحظر دخول مستخدميه فوراً حتى يتم رفع التعليق.' 
        : 'سيتم استئناف تشغيل المشغل وعودة وصوله المعتاد للنظام.',
      actionType: 'TOGGLE_SHOP_ACTIVE',
      requiredPermission: 'EDIT_WORKSHOPS',
      severity: isCurrentlyActive ? 'high' : 'medium',
      requiresPin: isCurrentlyActive,
      targetName: shopName,
      targetId: shopId,
      confirmText: isCurrentlyActive ? 'تأكيد التعليق وإلغاء التشغيل' : 'استئناف وتفعيل المشغل'
    }, () => {
      handleToggleActive(shopId);
    });
  };

  const requestDeleteUser = (acc: RegisteredAccount) => {
    executeSensitiveAction({
      id: `del-user-${acc.id}`,
      title: `حذف حساب المستخدم: ${acc.name}`,
      description: `سيتم حذف حساب (${acc.username}) المرتبط بمشغل (${acc.shopName}) وإلغاء صلاحية دخوله نهائياً.`,
      actionType: 'DELETE_USER',
      requiredPermission: 'EDIT_USERS',
      severity: 'medium',
      requiresPin: false,
      targetName: `${acc.name} (@${acc.username})`,
      targetId: acc.id,
      confirmText: 'حذف الحساب'
    }, () => {
      deleteRegisteredAccount(acc.id);
      setRegisteredAccounts(getRegisteredAccounts());
      deleteAdminVaultEntityFromCloud('account', acc.id).catch(() => {});
      showToast('تم حذف الحساب بنجاح');
    });
  };

  const requestPurgePlatform = () => {
    executeSensitiveAction({
      id: 'purge-all-system',
      title: 'تصفير شامل وإعادة ضبط المصنع (Purge All)',
      description: 'تحذير شديد الخطورة: سيتم مسح جميع المشاغل وسجلات العملاء والطلبيات والحسابات التجريبية نهائياً!',
      actionType: 'PURGE_PLATFORM',
      requiredPermission: 'PURGE_PLATFORM',
      severity: 'critical',
      requiresPin: true,
      confirmText: 'تصفير المنصة بالكامل'
    }, () => {
      purgeAllRunningInstances();
      setShops(getAdminShops());
      setRegisteredAccounts(getRegisteredAccounts());
      setAdminActionLogs(getAdminActionLogs());
      showToast('تم تصفير المنصة بالكامل بنجاح');
    });
  };

  const requestResetSecurityDefaults = () => {
    executeSensitiveAction({
      id: 'reset-security-lockouts',
      title: 'تصفير الأقفال وإعادة مهلة الخمول',
      description: 'سيتم فك كافة أقفال الحظر المؤقت وإعادة تعيين مهلة قفل الخمول إلى 15 دقيقة.',
      actionType: 'RESET_SECURITY',
      requiredPermission: 'MANAGE_SETTINGS',
      severity: 'high',
      requiresPin: true,
      confirmText: 'تصفير الأقفال والمهلة'
    }, () => {
      clearAllLockouts();
      setAdminInactivityMinutes(15);
      setInactivityMinutes(15);
      showToast('تم تصفير الأقفال وإعادة مهلة الخمول إلى 15 دقيقة بنجاح');
    });
  };

  const handleExtend = (shopId: string, days: number, reason?: string) => {
    if (!canManageSubscriptions) {
      showToast('محجوب أمنياً: حسابك لا يملك صلاحية تمديد الاشتراكات');
      return;
    }
    try {
      const updated = extendShopSubscription(shopId, days);
      setShops(updated);
      const target = updated.find((s) => s.id === shopId);
      if (target) {
        void patchShopOnServerWithReason(shopId, {
          subscriptionEndDate: target.subscriptionEndDate,
          reason: reason?.trim() || `تمديد الاشتراك (+${days} يوم)`
        }).then((r) => {
          if (r.success && r.data) {
            setShops((prev) => prev.map((s) => (s.id === shopId ? { ...s, ...r.data } : s)));
          }
        });
      }
      setAdminActionLogs(getAdminActionLogs());
      scheduleCloudVaultPush();
      showToast(`تم تمديد صلاحية المشغل (+${days} يوم) بنجاح`);
    } catch (err: any) {
      showToast(err?.message || 'تعذر تمديد الاشتراك');
    }
  };

  const handleAdjustSubscriptionDays = (shopId: string, deltaDays: number) => {
    if (!canManageSubscriptions) {
      showToast('محجوب أمنياً: حسابك لا يملك صلاحية تعديل أيام الاشتراكات');
      return;
    }
    try {
      const updated = adjustShopSubscriptionDays(shopId, deltaDays);
      setShops(updated);
      setAdminActionLogs(getAdminActionLogs());
      scheduleCloudVaultPush();
      showToast(`تم ${deltaDays >= 0 ? `إضافة +${deltaDays}` : `إنقاص ${deltaDays}`} يوم بنجاح`);
      setCustomDaysModalShop(null);
    } catch (err: any) {
      showToast(err?.message || 'تعذر تعديل مدة الاشتراك');
    }
  };

  const handleSetCustomEndDate = (shopId: string, newEndDate: string, reason?: string) => {
    if (!canManageSubscriptions) {
      showToast('محجوب أمنياً: حسابك لا يملك صلاحية تعديل اشتراكات المشاغل');
      return;
    }
    try {
      const updated = setShopSubscriptionCustomDate(shopId, newEndDate);
      setShops(updated);
      void patchShopOnServerWithReason(shopId, {
        subscriptionEndDate: newEndDate,
        reason: reason?.trim() || `تعديل موعد انتهاء الاشتراك إلى ${newEndDate}`
      }).then((r) => {
        if (r.success && r.data) {
          setShops((prev) => prev.map((s) => (s.id === shopId ? { ...s, ...r.data } : s)));
        }
      });
      setAdminActionLogs(getAdminActionLogs());
      scheduleCloudVaultPush();
      showToast(`تم تعيين موعد انتهاء الاشتراك الجديد (${newEndDate}) بنجاح`);
      setCustomDaysModalShop(null);
      setSubscriptionActionReason('');
    } catch (err: any) {
      showToast(err?.message || 'تعذر تعديل موعد انتهاء الاشتراك');
    }
  };

  const handleUpdatePlan = (shopId: string, newPlanId: SubscriptionPlanId, reason?: string) => {
    if (!canManageSubscriptions) {
      showToast('محجوب أمنياً: حسابك لا يملك صلاحية تعديل باقات المشاغل');
      return;
    }
    try {
      const updated = updateShopPlan(shopId, newPlanId);
      setShops(updated);
      const target = updated.find(s => s.id === shopId);
      if (target) {
        void patchShopOnServerWithReason(shopId, {
          planId: target.planId,
          planName: target.planName,
          subscriptionEndDate: target.subscriptionEndDate,
          isTrial: target.isTrial,
          reason: reason?.trim() || `تغيير الباقة إلى ${target.planName || newPlanId}`
        }).then((r) => {
          if (r.success && r.data) {
            setShops((prev) => prev.map((s) => (s.id === shopId ? { ...s, ...r.data } : s)));
          }
        });
      }
      setAdminActionLogs(getAdminActionLogs());
      scheduleCloudVaultPush();
      showToast(`تم تغيير باقة المشغل "${target?.name || ''}" بنجاح`);
      setPlanModalShop(null);
      setSubscriptionActionReason('');
    } catch (err: any) {
      showToast(err?.message || 'تعذر تغيير الباقة');
    }
  };

  const handleToggleAutoRenew = (shopId: string, nextAutoRenew: boolean) => {
    if (!canManageSubscriptions) {
      showToast('محجوب أمنياً: حسابك لا يملك صلاحية تعديل التجديد التلقائي');
      return;
    }
    try {
      const updated = toggleShopAutoRenew(shopId, nextAutoRenew);
      setShops(updated);
      setAdminActionLogs(getAdminActionLogs());
      scheduleCloudVaultPush();
      showToast(nextAutoRenew ? 'تم تفعيل التجديد التلقائي للاشتراك' : 'تم تحويل الاشتراك إلى تجديد يدوي');
    } catch (err: any) {
      showToast(err?.message || 'تعذر تحديث حالة التجديد');
    }
  };

  const handleToggleActive = (shopId: string) => {
    if (!canEditWorkshops) {
      showToast('محجوب أمنياً: حسابك (مشرف الدعم) يملك صلاحيات الاطلاع فقط ولا يملك تصريح تعديل أو إلغاء تشغيل المشاغل.');
      return;
    }
    try {
      const updated = toggleShopActive(shopId);
      setShops(updated);
      scheduleCloudVaultPush();
      const target = updated.find(s => s.id === shopId);
      showToast(target?.isActive !== false ? 'تم استئناف تشغيل وتفعيل المشغل' : 'تم تجميد وإلغاء تشغيل المشغل مؤقتاً');
    } catch (err: any) {
      showToast(err?.message || 'غير مصرح: لا تملك صلاحية تغيير حالة تشغيل المشغل');
    }
  };

  // Opens Audited Impersonation Modal before entering workshop simulation
  const handleSimulateShop = (shop: TailorShop) => {
    if (!canSimulateWorkshop) {
      showToast('محجوب أمنياً: حسابك لا يملك صلاحية محاكاة ومعاينة المشاغل');
      return;
    }
    if (shop.archivedAt) {
      showToast('لا يمكن الدخول الإداري إلى ورشة مؤرشفة قبل استعادتها.');
      return;
    }
    setSimModalShop(shop);
    setSimReasonInput('');
    setSimModeInput('readonly');
  };

  const handleConfirmAuditedSimulation = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!simModalShop) return;
    if (!simReasonInput.trim()) {
      showToast('يرجى كتابة سبب الدخول الإداري لتوثيقه في سجل التدقيق.');
      return;
    }
    setIsStartingSim(true);
    const simRes = await simulateWorkshopOnServer(simModalShop.id, {
      reason: simReasonInput.trim(),
      mode: simModeInput
    });
    setIsStartingSim(false);
    if (!simRes.success) {
      showToast(simRes.error || 'تعذر بدء جلسة الدخول الإداري من الخادم');
      return;
    }
    const shop = simModalShop;
    const modeLabel = simModeInput === 'authorized_support' ? 'دعم فني مفوّض' : 'معاينة قراءة فقط';
    logAdminAction('بدء الدخول الإداري الموثق', shop.name, `الوضع: ${modeLabel} — السبب: ${simReasonInput.trim()}`, shop.id);
    setSimModalShop(null);
    if (onStartSimulation) {
      onStartSimulation(shop, {
        reason: simRes.reason || simReasonInput.trim(),
        mode: simRes.mode || simModeInput,
        impersonatorName: simRes.impersonatorName || adminSession?.admin?.name,
        impersonatorRole: simRes.impersonatorRole || adminSession?.role
      });
    } else {
      saveShopProfile(shop);
      setSimulationSession({
        isSimulating: true,
        shopId: shop.id,
        shopName: shop.name,
        ownerName: shop.ownerName,
        shopCity: shop.city,
        shopPhone: shop.phone,
        businessType: shop.businessType,
        workshopType: 'thobe',
        planName: shop.planName,
        startedAt: new Date().toISOString(),
        reason: simRes.reason || simReasonInput.trim(),
        mode: simRes.mode || simModeInput,
        impersonatorName: simRes.impersonatorName || adminSession?.admin?.name,
        impersonatorRole: simRes.impersonatorRole || adminSession?.role
      });
      const simUser: User = {
        id: `sim-${shop.id}`,
        name: shop.ownerName || 'مدير المشغل (محاكاة)',
        email: '',
        role: 'owner',
        phone: shop.phone,
        shopId: shop.id,
        shopName: shop.name,
        avatar: '',
        isSimulation: true
      };
      setCurrentUser(simUser);
      onLoginAsUser?.(simUser);
      onBackToApp();
    }
  };

  const handleUpdateAlertTriage = async (alertId: string, status: AlertTriageStatus) => {
    const res = await updateAlertTriageApi(alertId, status);
    if (res.success && res.data) {
      setAlertTriageMap((prev) => ({ ...prev, [alertId]: res.data! }));
      showToast('تم تحديث حالة التنبيه وتوثيقها.');
    } else {
      showToast(res.error || 'تعذر تحديث حالة التنبيه.');
    }
  };

  const handleInlineShopFeaturesUpdate = (shopId: string, nextFeatures: ShopFeatures) => {
    try {
      const updated = updateShopFeatures(shopId, nextFeatures);
      setShops(updated);
      void patchShopOnServerWithReason(shopId, {
        featuresEnabled: nextFeatures,
        reason: 'تحديث مصفوفة مزايا الورشة'
      });
      setAdminActionLogs(getAdminActionLogs());
      scheduleCloudVaultPush();
      showToast('تم تحديث مزايا الورشة وتطبيقها فوراً.');
    } catch (err: any) {
      showToast(err?.message || 'تعذر تحديث مزايا الورشة');
    }
  };

  const handleInjectStressLoad = (shop: TailorShop, addCount: number) => {
    const res = injectStressLoadToWorkshop(shop.id, addCount);
    setStressDataVersion((v) => v + 1);
    setShops(getAdminShops());
    logAdminAction(
      'ضخ بيانات اختبار الضغط',
      shop.name,
      `تم ضخ +${res.addedOrders} طلب و+${res.addedClients} عميل عشوائي (الإجمالي: ${res.totalWorkshopOrders} طلب).`,
      shop.id
    );
    showToast(`تم ضخ +${res.addedOrders} طلب عشوائي بنجاح (إجمالي طلبات المشغل: ${res.totalWorkshopOrders.toLocaleString()})`);
  };

  const handleResetStressLoad = (shop: TailorShop) => {
    clearWorkshopStressData(shop.id);
    const res = injectStressLoadToWorkshop(shop.id, 350);
    setStressDataVersion((v) => v + 1);
    setShops(getAdminShops());
    logAdminAction(
      'إعادة تعبئة بيئة اختبار الضغط',
      shop.name,
      `تصفير البيانات وإعادة ضخ ${res.addedOrders} طلب عشوائي.`,
      shop.id
    );
    showToast(`تمت إعادة تعبئة المشغل بـ ${res.addedOrders} طلب عشوائي جديد`);
  };

  const handleSaveAnnouncement = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canManageAnnouncements) {
      showToast('محجوب أمنياً: حسابك لا يملك صلاحية تعديل أو نشر الإعلانات والتعميمات');
      return;
    }
    if (!announcementTitle.trim() || !announcementMsg.trim()) {
      showToast('يرجى كتابة عنوان ونص التعميم');
      return;
    }
    const item: PlatformAnnouncement = {
      id: generateSecureId('ann', 4),
      title: announcementTitle.trim(),
      message: announcementMsg.trim(),
      type: announcementType,
      isActive: isAnnouncementActive,
      createdAt: new Date().toISOString().slice(0, 10)
    };
    await savePlatformAnnouncement(item);
    setAnnouncement(item);
    logAdminAction('تحديث إعلان المنصة', 'كافة المشاغل', announcementTitle.trim());
    setAdminActionLogs(getAdminActionLogs());
    showToast(item.isActive ? 'تم حفظ ونشر التعميم على كافة المشاغل بنجاح' : 'تم حفظ التعميم مع إيقاف ظهوره للمشاغل');
  };

  const handleChangeAdminPin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canManageSettings) {
      showToast('محجوب أمنياً: لا تملك صلاحية تعديل رمز الأمان الثنائي');
      return;
    }
    const cleanPin = newAdminPin.trim();
    if (!/^\d{4,8}$/.test(cleanPin)) {
      showToast('رمز الأمان PIN يجب أن يتكون من 4 إلى 8 أرقام');
      return;
    }
    if (cleanPin !== confirmAdminPin.trim()) {
      showToast('رمزا الأمان غير متطابقين');
      return;
    }
    const res = await updateAdminSecurityOnServer({ newSecurityPin: cleanPin });
    if (!res.success) {
      showToast(res.error || 'تعذر تحديث رمز PIN الثنائي على الخادم');
      return;
    }
    setHasPinConfigured(true);
    if (typeof res.pinRequired === 'boolean') setPinRequired(res.pinRequired);
    setNewAdminPin('');
    setConfirmAdminPin('');
    showToast('تم تحديث رمز PIN الاختياري بنجاح');
  };

  const handleTogglePinRequired = async (nextRequired: boolean) => {
    if (adminSession?.role !== 'SUPER_ADMIN') {
      showToast('تبديل إلزامية رمز PIN مخصص للمدير العام الأعلى فقط.');
      return;
    }
    setIsTogglingPinRequired(true);
    try {
      const res = await updateAdminSecurityOnServer({ requirePin: nextRequired });
      if (!res.success) {
        showToast(res.error || 'تعذر تحديث إعداد رمز PIN على الخادم');
        return;
      }
      const effectivePinReq = typeof res.pinRequired === 'boolean' ? res.pinRequired : nextRequired;
      setPinRequired(effectivePinReq);
      if (typeof res.hasPinConfigured === 'boolean') {
        setHasPinConfigured(res.hasPinConfigured);
      }
      logAdminAction(
        effectivePinReq ? 'تفعيل إلزامية رمز PIN الثنائي' : 'إيقاف رمز PIN والاعتماد على كلمة المرور فقط',
        'بوابة الإدارة',
        effectivePinReq ? 'النظام يطلب كلمة المرور + PIN' : 'تسجيل دخول موحد بخطوة واحدة بكلمة المرور فقط'
      );
      setAdminActionLogs(getAdminActionLogs());
      showToast(
        effectivePinReq
          ? 'تم تفعيل رمز PIN الثنائي للعمليات والدخول'
          : 'تم إيقاف رمز PIN: الدخول وتنفيذ الإجراءات الآن بكلمة المرور فقط'
      );
    } finally {
      setIsTogglingPinRequired(false);
    }
  };

  const handleChangeMasterKey = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canManageSettings) {
      showToast('محجوب أمنياً: لا تملك صلاحية تعديل مفتاح التشفير المركزي');
      return;
    }
    const cleanKey = newMasterKey.trim().toUpperCase();
    if (cleanKey.length < 6) {
      showToast('مفتاح التشفير يجب ألا يقل عن 6 خانات');
      return;
    }
    const res = await updateAdminSecurityOnServer({ newMfaKey: cleanKey });
    if (!res.success) {
      showToast(res.error || 'تعذر تحديث مفتاح التشفير على الخادم');
      return;
    }
    setNewMasterKey('');
    showToast('تم تحديث Master Key بنجاح');
  };

  const handleGenerateRandomKey = () => {
    const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    const bytes = new Uint8Array(8);
    crypto.getRandomValues(bytes);
    const chars = Array.from(bytes, (b) => alphabet[b % alphabet.length]).join('');
    setNewMasterKey(`SEC-${chars.slice(0, 4)}-${chars.slice(4, 8)}-KSA`);
  };

  const handleRefreshSecurityOverview = async () => {
    setIsLoadingSecurityOverview(true);
    try {
      const res = await fetchAdminSecurityOverview();
      if (res.success && res.data) {
        setSecurityOverview(res.data);
        setHasCustomPortalPasscode(res.data.controls.hasCustomPortalPasscode);
        setPinRequired(res.data.controls.pinRequired);
        setHasPinConfigured(res.data.controls.hasPinConfigured);
      }
    } finally {
      setIsLoadingSecurityOverview(false);
    }
  };

  const handleRefreshPasskeysOverview = async () => {
    if (adminSession?.role !== 'SUPER_ADMIN') return;
    const pkInfo = await fetchAdminPasskeysOverview();
    setPasskeysList(pkInfo.passkeys);
    setRecoveryCodesCount(pkInfo.recoveryCodesCount);
    setHasRecoveryCodes(pkInfo.hasRecoveryCodes);
  };

  const handleRegisterAdminPasskey = async (customLabel?: string) => {
    if (adminSession?.role !== 'SUPER_ADMIN') {
      showToast('تفعيل البصمة الإدارية مخصص للمدير العام الأعلى فقط.');
      return;
    }
    setIsBusyPasskey(true);
    try {
      const res = await registerAdminBiometricPasskey(customLabel);
      if (!res.success) {
        showToast(res.error || 'تعذر تسجيل بصمة هذا الجهاز.');
        return;
      }
      await handleRefreshPasskeysOverview();
      logAdminAction('تفعيل بصمة الدخول الإدارية', 'بوابة الإدارة', res.passkey?.label || 'جهاز موثوق');
      setAdminActionLogs(getAdminActionLogs());
      showToast('تم تفعيل بصمة هذا الجهاز كوسيلة دخول أساسية للإدارة بنجاح');
    } finally {
      setIsBusyPasskey(false);
    }
  };

  const handleRemoveAdminPasskey = async (credentialId: string) => {
    if (adminSession?.role !== 'SUPER_ADMIN') {
      showToast('إدارة بصمات الدخول مخصصة للمدير العام الأعلى فقط.');
      return;
    }
    setIsBusyPasskey(true);
    try {
      const res = await removeAdminBiometricPasskey(credentialId);
      if (!res.success) {
        showToast(res.error || 'تعذر إلغاء ربط البصمة.');
        return;
      }
      await handleRefreshPasskeysOverview();
      logAdminAction('إلغاء ربط بصمة إدارية', 'بوابة الإدارة', credentialId);
      setAdminActionLogs(getAdminActionLogs());
      showToast('تم إلغاء ربط البصمة المحددة بنجاح');
    } finally {
      setIsBusyPasskey(false);
    }
  };

  const handleRegenerateRecoveryCodes = async () => {
    if (adminSession?.role !== 'SUPER_ADMIN') {
      showToast('توليد أكواد الاسترداد مخصص للمدير العام الأعلى فقط.');
      return;
    }
    setIsRegeneratingRecovery(true);
    try {
      const res = await regenerateAdminRecoveryCodesOnServer();
      if (!res.success || !res.codes) {
        showToast(res.error || 'تعذر توليد أكواد الاسترداد الجديدة.');
        return;
      }
      setLatestRecoveryCodes(res.codes);
      await handleRefreshPasskeysOverview();
      logAdminAction('تجديد أكواد الاسترداد الاحتياطية', 'بوابة الإدارة', 'تم إنشاء 4 أكواد استرداد جديدة صالحة لمرة واحدة');
      setAdminActionLogs(getAdminActionLogs());
      showToast('تم إنشاء 4 أكواد استرداد جديدة. يرجى حفظها في مكان آمن');
    } finally {
      setIsRegeneratingRecovery(false);
    }
  };

  const handleUpdateSecurityPolicy = async (patch: Partial<ServerSecurityPolicy>) => {
    if (adminSession?.role !== 'SUPER_ADMIN') {
      showToast('تحديث سياسات الأمان مخصص للمدير العام الأعلى فقط.');
      return;
    }
    setIsSavingSecurityPolicy(true);
    try {
      const res = await updateAdminSecurityPolicyOnServer(patch);
      if (!res.success) {
        showToast(res.error || 'تعذر تحديث سياسة الأمان على الخادم.');
        return;
      }
      await handleRefreshSecurityOverview();
      setAdminActionLogs(getAdminActionLogs());
      showToast('تم تحديث وحفظ سياسة الأمان بنجاح');
    } finally {
      setIsSavingSecurityPolicy(false);
    }
  };

  const handleRevokeAllSessions = async () => {
    if (adminSession?.role !== 'SUPER_ADMIN') {
      showToast('إنهاء الجلسات النشطة مخصص للمدير العام الأعلى فقط.');
      return;
    }
    setIsRevokingSessions(true);
    try {
      const res = await revokeAllAdminSessionsOnServer();
      if (!res.success) {
        showToast(res.error || 'تعذر إنهاء الجلسات النشطة.');
        return;
      }
      await handleRefreshSecurityOverview();
      setAdminActionLogs(getAdminActionLogs());
      showToast('تم إنهاء كافة الجلسات الإدارية الأخرى وتجديد جلستك الحالية بأمان');
    } finally {
      setIsRevokingSessions(false);
    }
  };

  const handleExportSecuritySnapshot = async () => {
    if (!canExportBackups) {
      showToast('محجوب أمنياً: لا تملك صلاحية تصدير التقارير الأمنية.');
      return;
    }
    const res = await fetchSecuritySnapshotFromServer();
    if (!res.success || !res.snapshot) {
      showToast(res.error || 'تعذر تصدير تقرير الأمان.');
      return;
    }
    try {
      const blob = new Blob([JSON.stringify(res.snapshot, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `ghorzah_security_report_${new Date().toISOString().slice(0, 10)}.json`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      showToast('تم تصدير تقرير الحوكمة والأمان JSON بنجاح');
    } catch {
      showToast('تعذر تنزيل ملف التقرير.');
    }
  };

  const handleClearLockouts = async () => {
    if (!canManageSettings) {
      showToast('محجوب أمنياً: لا تملك صلاحية فك أقفال النظام');
      return;
    }
    clearAllLockouts();
    const srvRes = await clearServerLockoutsOnServer();
    await handleRefreshSecurityOverview();
    showToast(
      srvRes.success
        ? `تم فك جميع الأقفال والحظر على الخادم والمتصفح (${srvRes.clearedLockouts || 0})`
        : 'تم فك جميع الأقفال والحظر المحلي بنجاح'
    );
  };

  const handleResetDefaults = () => {
    if (!canManageSettings) {
      showToast('محجوب أمنياً: لا تملك صلاحية استعادة إعدادات الأمان');
      return;
    }
    requestResetSecurityDefaults();
  };

  const handleCreateUserAccount = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canEditUsers) {
      showToast('محجوب أمنياً: لا تملك صلاحية إنشاء حسابات المستخدمين');
      return;
    }
    const cleanName = newUserName.trim();
    const cleanUsername = newUserUsername.trim().toLowerCase();
    const cleanPass = newUserPassword.trim();
    const cleanEmail = (newUserEmail.trim() || `${cleanUsername}@tailor.sa`).toLowerCase();

    if (!cleanName || !cleanUsername || !newUserShopId || cleanPass.length < 4) {
      showToast('يرجى ملء جميع الحقول المطلوبة وإدخال كلمة مرور من 4 خانات على الأقل');
      return;
    }
    if (!/^[a-zA-Z0-9_.-]{3,40}$/.test(cleanUsername)) {
      showToast('اسم المستخدم يجب أن يتكون من أحرف إنجليزية أو أرقام (3-40 خانة)');
      return;
    }

    const targetShop = shops.find(s => s.id === newUserShopId);
    try {
      setIsCreatingUser(true);
      const serverRes = await createWorkshopUserOnServer({
        name: cleanName,
        username: cleanUsername,
        email: cleanEmail,
        phone: newUserPhone.trim(),
        password: cleanPass,
        role: newUserRole,
        shopId: newUserShopId,
        shopName: targetShop?.name || 'مشغل خياطة'
      });
      if (!serverRes.success || !serverRes.user) {
        showToast(serverRes.error || 'تعذر إنشاء الحساب على الخادم.');
        return;
      }
      const nextAccs = [serverRes.user, ...getRegisteredAccounts().filter((a) => a.id !== serverRes.user!.id)];
      persistRegisteredAccounts(nextAccs);
      setRegisteredAccounts(nextAccs);
      logAdminAction('إنشاء حساب مستخدم', targetShop?.name || 'مشغل', `${cleanName} (${newUserRole})`);
      setAdminActionLogs(getAdminActionLogs());
      scheduleCloudVaultPush(400);
      setIsCreateUserModalOpen(false);
      setNewUserName('');
      setNewUserUsername('');
      setNewUserEmail('');
      setNewUserPhone('');
      setNewUserPassword('');
      showToast('تم إنشاء وتفعيل الحساب بنجاح');
    } finally {
      setIsCreatingUser(false);
    }
  };

  const analytics = calculatePlatformAnalytics(shops);
  const alerts = useMemo(() => getAdministrativeAlerts(shops), [shops]);
  const shopNameMap = useMemo(() => {
    const map: Record<string, string> = {};
    shops.forEach(s => {
      map[s.id] = s.name;
    });
    return map;
  }, [shops]);
  const globalOrders = useMemo(() => getStoredOrders(), [activeTab, shops, stressDataVersion]);
  const globalFabrics = useMemo(() => getStoredFabrics(), [activeTab, shops, stressDataVersion]);

  // Real Platform Operational Metrics derived directly from stored orders and fabrics (No mock data)
  const realOperationalMetrics = useMemo(() => {
    let totalOrderRevenue = 0;
    let totalCollectedDeposits = 0;
    let totalRemainingBalances = 0;
    let urgentOrdersCount = 0;
    let deliveredOrdersCount = 0;
    let inProgressOrdersCount = 0;

    globalOrders.forEach(o => {
      const total = Number(o.totalPrice) || 0;
      const dep = Number(o.deposit) || 0;
      const rem = typeof o.remainingPrice === 'number' ? o.remainingPrice : Math.max(0, total - dep);
      totalOrderRevenue += total;
      totalCollectedDeposits += dep;
      totalRemainingBalances += Math.max(0, rem);
      if (o.isUrgent) urgentOrdersCount++;
      if (o.status === 'delivered') deliveredOrdersCount++;
      else if (o.status !== 'cancelled') inProgressOrdersCount++;
    });

    return {
      totalOrders: globalOrders.length,
      totalOrderRevenue,
      totalCollectedDeposits,
      totalRemainingBalances,
      urgentOrdersCount,
      deliveredOrdersCount,
      inProgressOrdersCount,
      totalFabricsCount: globalFabrics.length
    };
  }, [globalOrders, globalFabrics]);

  // Precomputed Live Stats per Workshop
  const workshopStatsMap = useMemo(() => {
    const map: Record<string, WorkshopLiveStats> = {};
    shops.forEach(s => {
      map[s.id] = getWorkshopLiveStats(s.id);
    });
    return map;
  }, [shops, globalOrders, globalFabrics, registeredAccounts, stressDataVersion]);

  // Top Workshops Leaderboard sorted by revenue & orders
  const topWorkshopsLeaderboard = useMemo(() => {
    return [...shops]
      .map(s => ({
        shop: s,
        stats: workshopStatsMap[s.id] || {
          ordersCount: 0,
          clientsCount: 0,
          fabricsCount: 0,
          staffCount: 1,
          urgentOrdersCount: 0,
          totalRevenue: 0,
          lowStockCount: 0
        },
        sub: getShopSubscriptionDetails(s.subscriptionEndDate)
      }))
      .sort((a, b) => (b.stats.totalRevenue - a.stats.totalRevenue) || (b.stats.ordersCount - a.stats.ordersCount));
  }, [shops, workshopStatsMap]);

  // Unique cities list for filter
  const availableCities = useMemo(() => {
    const set = new Set<string>();
    shops.forEach(s => {
      if (s.city && s.city.trim()) set.add(s.city.trim());
    });
    return Array.from(set);
  }, [shops]);

  // Google Cloud Vault Handlers
  const handleSyncCloudVaultNow = async () => {
    if (!isAdminGoogleUser(auth.currentUser)) {
      await handleConnectGoogleCloudVault();
      return;
    }
    setIsVaultSyncing(true);
    try {
      const [res] = await Promise.all([
        syncAdminVaultWithCloud('auto'),
        pullAdminAuthFromCloud().catch(() => null)
      ]);
      await handleRefreshPasskeysOverview();
      if (!res.success) {
        showToast(res.error || 'تعذر إتمام المزامنة السحابية');
        return;
      }
      if (hasAdminPermission('VIEW_WORKSHOPS')) {
        const refreshedShops = await fetchAdminShopsFromServer();
        if (refreshedShops) setShops(refreshedShops);
      }
      if (hasAdminPermission('VIEW_USERS')) {
        const refreshedUsers = await fetchWorkshopUsersFromServer('all');
        if (refreshedUsers) {
          persistRegisteredAccounts(refreshedUsers);
          setRegisteredAccounts(refreshedUsers);
        }
      }
      showToast(
        `تمت المزامنة السحابية (استعادة ${res.restoredShops} مشغل / ${res.restoredUsers} حساب، حفظ ${res.pushedShops} مشغل / ${res.pushedUsers} حساب)`
      );
    } catch {
      showToast('تعذر الاتصال بخزينة سحابة جوجل حالياً');
    } finally {
      setIsVaultSyncing(false);
    }
  };

  const handleConnectGoogleCloudVault = async () => {
    setIsVaultSyncing(true);
    try {
      const res = await signInWithGooglePopup();
      if (!res.success || !res.user) {
        showToast(res.error || 'تعذر ربط حساب جوجل');
        return;
      }
      setFirebaseUser(res.user);
      if (!isAdminGoogleUser(res.user)) {
        showToast(`الحساب (${res.user.email || ''}) غير مصرح لإدارة الخزينة السحابية`);
        return;
      }
      showToast(`تم ربط حساب الإدارة (${res.user.email}) — جاري مزامنة الحسابات والأمان...`);
      const [syncRes] = await Promise.all([
        syncAdminVaultWithCloud('auto'),
        pullAdminAuthFromCloud().catch(() => null)
      ]);
      await handleRefreshPasskeysOverview();
      if (syncRes.success) {
        if (hasAdminPermission('VIEW_WORKSHOPS')) {
          const refreshedShops = await fetchAdminShopsFromServer();
          if (refreshedShops) setShops(refreshedShops);
        }
        if (hasAdminPermission('VIEW_USERS')) {
          const refreshedUsers = await fetchWorkshopUsersFromServer('all');
          if (refreshedUsers) {
            persistRegisteredAccounts(refreshedUsers);
            setRegisteredAccounts(refreshedUsers);
          }
        }
        showToast(
          `تمت المزامنة: ${syncRes.shops?.length ?? shops.length} مشغل و ${syncRes.users?.length ?? registeredAccounts.length} حساب محفوظين سحابياً`
        );
      } else {
        showToast('تم ربط حساب جوجل ومزامنة إعدادات أمان الإدارة سحابياً');
      }
    } catch {
      showToast('تعذر إتمام ربط الخزينة السحابية الآن');
    } finally {
      setIsVaultSyncing(false);
    }
  };

  const handleDisconnectGoogleCloud = async () => {
    await signOutFirebase();
    showToast('تم فصل حساب جوجل عن الخزينة السحابية');
  };

  // Export & Import Platform Backup Handlers
  const handleExportPlatformBackup = async () => {
    if (!canExportBackups) {
      showToast('محجوب أمنياً: حسابك لا يملك صلاحية تصدير النسخ الاحتياطية');
      return;
    }
    try {
      const res = await exportPlatformVaultBackupJSON();
      const blob = new Blob([res.json], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `khayat_platform_backup_${new Date().toISOString().slice(0, 10)}.json`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      logAdminAction(
        'تصدير نسخة احتياطية للمنصة',
        'كافة المشاغل والحسابات',
        `تصدير ملف JSON شامل (${res.shopsCount} مشغل، ${res.usersCount} حساب)`
      );
      setAdminActionLogs(getAdminActionLogs());
      showToast(`تم تصدير النسخة الكاملة (${res.shopsCount} مشغل و ${res.usersCount} حساب بكلمات مرورها المشفرة)`);
    } catch {
      showToast('تعذر تصدير النسخة الاحتياطية');
    }
  };

  const handleExportSingleShopBackup = (shop: TailorShop) => {
    if (!canExportBackups) {
      showToast('محجوب أمنياً: حسابك لا يملك صلاحية تصدير بيانات المشاغل');
      return;
    }
    try {
      const jsonStr = exportSingleShopJSON(shop);
      const blob = new Blob([jsonStr], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `workshop_${shop.username || shop.id}_${new Date().toISOString().slice(0, 10)}.json`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      showToast(`تم تصدير بيانات مشغل "${shop.name}" بنجاح`);
    } catch {
      showToast('تعذر تصدير بيانات المشغل');
    }
  };

  const handleImportBackupFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (evt) => {
      const content = evt.target?.result as string;
      if (!content) return;
      executeSensitiveAction({
        id: `import-backup-${Date.now()}`,
        title: 'استعادة وتحديث بيانات المنصة من ملف نسخ احتياطي',
        description: `سيتم استيراد بيانات المشاغل والحسابات من الملف (${file.name}) وتحديث السجلات المركزية.`,
        actionType: 'PURGE_PLATFORM',
        requiredPermission: 'PURGE_PLATFORM',
        severity: 'high',
        requiresPin: true,
        confirmText: 'تأكيد الاستيراد والتحديث'
      }, async () => {
        const res = await restorePlatformBackupJSON(content);
        if (res.success) {
          setShops(getAdminShops());
          setRegisteredAccounts(getRegisteredAccounts());
          setAdminActionLogs(getAdminActionLogs());
          scheduleCloudVaultPush(300);
          showToast(`تم استعادة (${res.shopsCount}) مشغل و (${res.usersCount}) حساب بنجاح`);
        } else {
          const legacyRes = importPlatformBackupJSON(content);
          if (legacyRes.success) {
            setShops(getAdminShops());
            setAdminActionLogs(getAdminActionLogs());
            scheduleCloudVaultPush(300);
            showToast(`تم استيراد وتحديث (${legacyRes.count}) مشغل بنجاح`);
          } else {
            showToast(res.error || legacyRes.error || 'فشل استيراد ملف النسخة الاحتياطية');
          }
        }
      });
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  // Batch Selection & Actions for Workshops
  const toggleSelectShop = (shopId: string) => {
    setSelectedShopIds(prev =>
      prev.includes(shopId) ? prev.filter(id => id !== shopId) : [...prev, shopId]
    );
  };

  const handleBatchExtendSelected = (days: number) => {
    if (!canManageSubscriptions || selectedShopIds.length === 0) {
      showToast('محجوب أمنياً أو لم يتم تحديد مشاغل');
      return;
    }
    try {
      const updated = batchExtendShops(selectedShopIds, days);
      setShops(updated);
      setAdminActionLogs(getAdminActionLogs());
      scheduleCloudVaultPush();
      showToast(`تم تمديد اشتراك (${selectedShopIds.length}) مشاغل بمقدار +${days} يوم بنجاح`);
      setSelectedShopIds([]);
    } catch (err: any) {
      showToast(err?.message || 'تعذر تنفيذ التمديد الجماعي');
    }
  };

  const handleBatchToggleSelected = (setActiveState: boolean) => {
    if (!canEditWorkshops || selectedShopIds.length === 0) {
      showToast('محجوب أمنياً أو لم يتم تحديد مشاغل');
      return;
    }
    executeSensitiveAction({
      id: `batch-toggle-${Date.now()}`,
      title: setActiveState ? `تفعيل جماعي لـ (${selectedShopIds.length}) مشاغل` : `تعليق جماعي لـ (${selectedShopIds.length}) مشاغل`,
      description: setActiveState
        ? `سيتم استئناف تفعيل (${selectedShopIds.length}) مشاغل محددة فوراً.`
        : `سيتم تعليق وتجميد (${selectedShopIds.length}) مشاغل محددة مؤقتاً بقرار إداري.`,
      actionType: 'TOGGLE_SHOP_ACTIVE',
      requiredPermission: 'EDIT_WORKSHOPS',
      severity: setActiveState ? 'medium' : 'high',
      requiresPin: !setActiveState,
      confirmText: setActiveState ? 'تأكيد التفعيل الجماعي' : 'تأكيد التعليق الجماعي'
    }, () => {
      const updated = batchToggleActive(selectedShopIds, setActiveState);
      setShops(updated);
      setAdminActionLogs(getAdminActionLogs());
      scheduleCloudVaultPush();
      showToast(setActiveState ? `تم تفعيل (${selectedShopIds.length}) مشاغل بنجاح` : `تم تعليق (${selectedShopIds.length}) مشاغل بنجاح`);
      setSelectedShopIds([]);
    });
  };

  const handleBatchDeleteSelected = () => {
    if (!canDeleteWorkshops || selectedShopIds.length === 0) {
      showToast('محجوب أمنياً: الحذف الجماعي يتطلب صلاحية المدير العام');
      return;
    }
    executeSensitiveAction({
      id: `batch-del-${Date.now()}`,
      title: `حذف نهائي جماعي لـ (${selectedShopIds.length}) مشاغل`,
      description: `تحذير شديد الخطورة: سيتم مسح (${selectedShopIds.length}) مشاغل محددة وكافة سجلاتها نهائياً من المنصة.`,
      actionType: 'DELETE_WORKSHOP',
      requiredPermission: 'DELETE_WORKSHOPS',
      severity: 'critical',
      requiresPin: true,
      confirmText: 'حذف المشاغل المحددة نهائياً'
    }, () => {
      const deletedIds = [...selectedShopIds];
      const deletedSet = new Set(deletedIds);
      const affectedAccounts = registeredAccounts.filter((a) => deletedSet.has(a.shopId));
      const updated = batchDeleteShops(deletedIds);
      setShops(updated);
      setAdminActionLogs(getAdminActionLogs());
      deletedIds.forEach((id) => deleteAdminVaultEntityFromCloud('shop', id).catch(() => {}));
      affectedAccounts.forEach((acc) => deleteAdminVaultEntityFromCloud('account', acc.id).catch(() => {}));
      showToast(`تم حذف (${deletedIds.length}) مشاغل بنجاح`);
      setSelectedShopIds([]);
    });
  };

  // Copy & WhatsApp Helpers for Admin
  const handleCopyShopCredentials = async (shop: TailorShop) => {
    const text = `بيانات الدخول الرسمية - منصة غرزة السحابية:\nالمشغل: ${shop.name}\nالتخصص: مشغل أثواب\nاسم المستخدم: ${shop.username || '-'}\nكلمة المرور: مشفرة ومحمية (استخدم كلمة المرور المسلمة عند التفعيل أو أعد تعيينها من التعديل)\nصلاحية الاشتراك حتى: ${shop.subscriptionEndDate}`;
    const ok = await copyTextToClipboard(text);
    showToast(ok ? `تم نسخ بيانات "${shop.name}" إلى الحافظة` : 'تعذر النسخ التلقائي');
  };

  const getWhatsAppUrlForShop = (shop: TailorShop, mode: 'credentials' | 'renewal') => {
    const rawPhone = (shop.whatsapp || shop.phone || '').replace(/\D/g, '');
    const normalizedPhone = rawPhone.startsWith('05')
      ? `966${rawPhone.slice(1)}`
      : rawPhone.startsWith('7') && rawPhone.length === 9
        ? `967${rawPhone}`
        : rawPhone;
    const sub = getShopSubscriptionDetails(shop.subscriptionEndDate);
    const msg = mode === 'renewal'
      ? `السلام عليكم ورحمة الله وبركاته،\nالأخ الكريم / ${shop.ownerName || 'مدير المشغل'} المحترم\nتحية طيبة من إدارة منصة غرزة السحابية 🌟\n\nنود إشعاركم بأن اشتراك مشغلكم (${shop.name}) ضمن باقة (${shop.planName || shop.planId}) ${sub.daysRemaining < 0 ? `منتهي منذ ${Math.abs(sub.daysRemaining)} يوم` : `ينتهي بتاريخ ${shop.subscriptionEndDate} (متبقي ${sub.daysRemaining} يوم)`}.\n\nنسعد بخدمتكم لتجديد الباقة واستمرار عمل المشغل بكل سلاسة.`
      : `السلام عليكم ورحمة الله وبركاته،\nالأخ الكريم / ${shop.ownerName || 'مدير المشغل'} المحترم\nمرحباً بكم في منصة غرزة السحابية 🌟\n\nبيانات حساب مشغلكم (${shop.name}):\n• اسم المستخدم: ${shop.username || '-'}\n• حالة كلمة المرور: محمية ومشفرة (يمكن طلب إعادة تعيينها عند الحاجة)\n• الباقة: ${shop.planName || shop.planId}\n• الصلاحية حتى: ${shop.subscriptionEndDate}\n\nنتمنى لكم دوام التوفيق والنجاح.`;
    return `https://wa.me/${normalizedPhone}?text=${encodeURIComponent(msg)}`;
  };

  // Filtered Audit Logs
  const filteredActionLogs = useMemo(() => {
    return adminActionLogs.filter(log => {
      if (logActionFilter !== 'all') {
        if (!log.action.toLowerCase().includes(logActionFilter.toLowerCase())) return false;
      }
      if (!logSearchQuery.trim()) return true;
      const q = logSearchQuery.trim().toLowerCase();
      return (
        log.action.toLowerCase().includes(q) ||
        (log.targetShopName || '').toLowerCase().includes(q) ||
        (log.details || '').toLowerCase().includes(q) ||
        (log.adminUser || '').toLowerCase().includes(q)
      );
    });
  }, [adminActionLogs, logSearchQuery, logActionFilter]);

  const globalSearchResults = useMemo(() => {
    if (!deferredGlobalSearch.trim()) return [];
    const q = deferredGlobalSearch.trim().toLowerCase();
    const shopMatches = shops
      .filter(s => s.name.toLowerCase().includes(q) || (s.ownerName || '').toLowerCase().includes(q) || (s.phone || '').includes(q))
      .map(s => ({ type: 'shop' as const, id: s.id, title: s.name, subtitle: `${s.city} - ${s.phone}`, shop: s }));
    const userMatches = registeredAccounts
      .filter(u => u.name.toLowerCase().includes(q) || u.username.toLowerCase().includes(q) || u.phone.includes(q))
      .map(u => ({ type: 'user' as const, id: u.id, title: u.name, subtitle: `${u.shopName} (${u.username})`, user: u }));
    return [...shopMatches, ...userMatches].slice(0, 8);
  }, [deferredGlobalSearch, shops, registeredAccounts]);

  const thobeShopsCount = shops.length;

  const filteredShops = useMemo(() => {
    const list = shops.filter(shop => {
      if (shopCityFilter !== 'all' && (shop.city || '').trim() !== shopCityFilter) return false;

      const sub = getShopSubscriptionDetails(shop.subscriptionEndDate);
      const isSuspended = shop.isActive === false;

      if (statusFilter === 'suspended' && !isSuspended) return false;
      if (statusFilter !== 'suspended' && isSuspended && statusFilter !== 'all') return false;
      if (statusFilter === 'trial' && !shop.isTrial) return false;
      if (statusFilter === 'active' && (sub.status !== 'active' || isSuspended)) return false;
      if (statusFilter === 'expiring' && (sub.status !== 'expiring' || isSuspended)) return false;
      if (statusFilter === 'expired' && (sub.status !== 'expired' || isSuspended)) return false;

      if (deferredShopSearchQuery.trim()) {
        const q = deferredShopSearchQuery.trim().toLowerCase();
        return (
          shop.name.toLowerCase().includes(q) ||
          (shop.ownerName || '').toLowerCase().includes(q) ||
          (shop.phone || '').includes(q) ||
          (shop.city || '').toLowerCase().includes(q) ||
          (shop.username || '').toLowerCase().includes(q)
        );
      }
      return true;
    });

    if (shopSortBy === 'default') return list;
    return [...list].sort((a, b) => {
      if (shopSortBy === 'name') return a.name.localeCompare(b.name, 'ar');
      if (shopSortBy === 'days_asc') {
        return getShopSubscriptionDetails(a.subscriptionEndDate).daysRemaining - getShopSubscriptionDetails(b.subscriptionEndDate).daysRemaining;
      }
      if (shopSortBy === 'days_desc') {
        return getShopSubscriptionDetails(b.subscriptionEndDate).daysRemaining - getShopSubscriptionDetails(a.subscriptionEndDate).daysRemaining;
      }
      if (shopSortBy === 'orders_desc') {
        return (workshopStatsMap[b.id]?.ordersCount || 0) - (workshopStatsMap[a.id]?.ordersCount || 0);
      }
      if (shopSortBy === 'revenue_desc') {
        return (workshopStatsMap[b.id]?.totalRevenue || 0) - (workshopStatsMap[a.id]?.totalRevenue || 0);
      }
      return 0;
    });
  }, [shops, shopCityFilter, statusFilter, deferredShopSearchQuery, shopSortBy, workshopStatsMap]);

  const filteredUsers = useMemo(() => {
    return registeredAccounts.filter(acc => {
      if (userRoleFilter !== 'all' && acc.role !== userRoleFilter) return false;
      if (userShopFilter !== 'all' && acc.shopId !== userShopFilter) return false;
      if (!deferredUserSearchQuery.trim()) return true;
      const q = deferredUserSearchQuery.trim().toLowerCase();
      return (
        acc.name.toLowerCase().includes(q) ||
        acc.username.toLowerCase().includes(q) ||
        acc.phone.includes(q) ||
        acc.shopName.toLowerCase().includes(q)
      );
    });
  }, [registeredAccounts, userRoleFilter, userShopFilter, deferredUserSearchQuery]);

  const filteredSubscriptions = useMemo(() => {
    return shops.filter(s => {
      const sub = getShopSubscriptionDetails(s.subscriptionEndDate);
      if (subStatusFilter === 'active' && sub.status !== 'active') return false;
      if (subStatusFilter === 'expiring' && sub.status !== 'expiring') return false;
      if (subStatusFilter === 'expired' && sub.status !== 'expired') return false;
      if (subStatusFilter === 'trial' && !s.isTrial) return false;

      if (subPlanFilter !== 'all' && s.planId !== subPlanFilter && s.subscriptionPeriod !== subPlanFilter) {
        return false;
      }

      if (!deferredSubSearchQuery.trim()) return true;
      const q = deferredSubSearchQuery.trim().toLowerCase();
      return (
        s.name.toLowerCase().includes(q) ||
        (s.ownerName || '').toLowerCase().includes(q) ||
        (s.city || '').toLowerCase().includes(q) ||
        (s.planName || '').toLowerCase().includes(q) ||
        (s.phone || '').includes(q)
      );
    });
  }, [shops, deferredSubSearchQuery, subStatusFilter, subPlanFilter]);

  const filteredGlobalOrders = useMemo(() => {
    return globalOrders.filter(ord => {
      if (orderWorkshopFilter !== 'all' && ord.workshopId !== orderWorkshopFilter) return false;
      if (orderStatusFilter === 'urgent') {
        if (!ord.isUrgent) return false;
      } else if (orderStatusFilter !== 'all' && ord.status !== orderStatusFilter) {
        return false;
      }
      if (!deferredOrderSearchQuery.trim()) return true;
      const q = deferredOrderSearchQuery.trim().toLowerCase();
      return (
        String(ord.orderNumber || '').toLowerCase().includes(q) ||
        (ord.clientName || '').toLowerCase().includes(q) ||
        (ord.clientPhone || '').includes(q) ||
        (ord.garmentType || '').toLowerCase().includes(q)
      );
    });
  }, [globalOrders, orderWorkshopFilter, orderStatusFilter, deferredOrderSearchQuery]);

  const filteredGlobalFabrics = useMemo(() => {
    return globalFabrics.filter(fab => {
      if (inventoryWorkshopFilter !== 'all' && fab.workshopId !== inventoryWorkshopFilter) return false;
      const isLow = fab.quantity <= fab.minAlertThreshold;
      if (inventoryStockFilter === 'low' && !isLow) return false;
      if (inventoryStockFilter === 'healthy' && isLow) return false;
      if (!deferredInventorySearchQuery.trim()) return true;
      const q = deferredInventorySearchQuery.trim().toLowerCase();
      return (
        fab.name.toLowerCase().includes(q) ||
        (fab.color || '').toLowerCase().includes(q) ||
        (fab.location || '').toLowerCase().includes(q)
      );
    });
  }, [globalFabrics, inventoryWorkshopFilter, inventoryStockFilter, deferredInventorySearchQuery]);

  const filteredAlerts = useMemo(() => {
    if (alertSeverityFilter === 'all') return alerts;
    return alerts.filter(a => a.severity === alertSeverityFilter);
  }, [alerts, alertSeverityFilter]);

  // البوابة الإدارية الموحدة: التحقق عبر نافذة تسجيل الدخول المرجعية الفاخرة
  if (!isGateUnlocked || !isAuthenticated || !adminSession) {
    return (
      <div className="min-h-screen bg-[#EEF2F5] dark:bg-[#192730] flex flex-col items-center justify-center p-4">
        <LoginModal
          isOpen={true}
          isForcedLock={false}
          initialTab="admin"
          onClose={handleBackToMainApp}
          onLoginSuccess={(user) => {
            if (onLoginAsUser) onLoginAsUser(user);
            handleBackToMainApp();
          }}
          onOpenAdmin={() => {
            const unlocked = isPortalGateUnlocked();
            const authed = isAdminAuthenticated();
            const sess = getVerifiedAdminSession();
            setIsGateUnlocked(unlocked);
            setIsAuthenticated(authed);
            setAdminSession(sess);
            setAdminAccountsList(getAdminAccounts());
            if (sess) {
              showToast(`تم الدخول بنجاح بصلاحيات: ${ROLE_LABELS[sess.role].title}`);
            }
          }}
          currentUser={null}
        />
      </div>
    );
  }

  interface NavItem {
    id: AdminTab;
    label: string;
    icon: React.ElementType;
    count: number | null;
    badgeColor?: string;
  }

  const openTicketsCount = supportTickets.filter((t) => t.status === 'open' || t.status === 'in_progress').length;
  const openErrorsCount = (monitoringSnapshot?.errors || []).filter((e) => e.status !== 'resolved').length;
  const confirmedSubRevenue = financeLedger.filter((e) => e.paymentStatus === 'confirmed').reduce((s, e) => s + e.netAmount, 0);
  const pendingSubRevenue = financeLedger.filter((e) => e.paymentStatus === 'pending').reduce((s, e) => s + e.netAmount, 0);
  const serverHealthStatus: 'healthy' | 'degraded' | 'critical' = !monitoringSnapshot
    ? 'healthy'
    : monitoringSnapshot.apiMetrics.server5xx > 0 || monitoringSnapshot.apiMetrics.errorRatePct >= 5
    ? 'critical'
    : monitoringSnapshot.apiMetrics.p95LatencyMs > 1200
    ? 'degraded'
    : 'healthy';

  const TAB_ICON_MAP: Record<AdminTab, React.ComponentType<{ className?: string }>> = {
    dashboard: LayoutGrid,
    alerts: Bell,
    analytics: TrendingUp,
    shops: Building2,
    orders: ClipboardList,
    inventory: Package,
    subscriptions: CreditCard,
    finance: Wallet,
    users: Users,
    admins: ShieldCheck,
    features: Sliders,
    support: LifeBuoy,
    monitoring: Activity,
    logs: History,
    global_settings: Globe,
    settings: Settings
  };

  const unresolvedAlertsCount = alerts.filter((a) => alertTriageMap[a.id]?.status !== 'resolved').length;

  const navGroups = buildAdminNavGroups(hasActiveAdminPermission, {
    shops: shops.length,
    urgentSubscriptions: analytics.expiringSoonShops + analytics.expiredShops,
    financeEntries: financeLedger.length,
    users: registeredAccounts.length,
    admins: adminAccountsList.length,
    orders: globalOrders.length,
    fabrics: globalFabrics.length,
    openTickets: openTicketsCount,
    openErrors: openErrorsCount,
    unresolvedAlerts: unresolvedAlertsCount,
    auditLogs: adminActionLogs.length
  });

  const breadcrumbs = buildAdminBreadcrumbs(
    activeTab,
    selectedShopForDetail ? (shops.find((s) => s.id === selectedShopForDetail.id)?.name || selectedShopForDetail.name) : null
  );
  const activeTabMeta = getAdminTabMeta(activeTab);

  const handleGlobalRefresh = async () => {
    if (hasActiveAdminPermission('VIEW_WORKSHOPS')) {
      const serverShops = await fetchAdminShopsFromServer();
      setShops(serverShops || getAdminShops());
    }
    const serverUsers = hasActiveAdminPermission('VIEW_USERS') ? await fetchWorkshopUsersFromServer('all') : null;
    if (serverUsers) {
      persistRegisteredAccounts(serverUsers);
      setRegisteredAccounts(serverUsers);
    } else {
      setRegisteredAccounts(getRegisteredAccounts());
    }
    const serverLogs = hasActiveAdminPermission('VIEW_LOGS') ? await fetchServerAdminAuditLogs() : null;
    setAdminActionLogs(serverLogs || getAdminActionLogs());
    const serverAdmins = await fetchAdminAccountsFromServer();
    if (serverAdmins) setAdminAccountsList(serverAdmins);
    const serverAnn = await fetchPlatformAnnouncementFromServer();
    if (serverAnn) setAnnouncement(serverAnn);
    const serverPlatformSettings = await fetchGlobalPlatformSettingsApi();
    if (serverPlatformSettings.success && serverPlatformSettings.data) {
      setGlobalPlatformSettings(serverPlatformSettings.data);
      setGlobalSettingsSource('server');
    }
    showToast('تم تحديث البيانات الحالية بنجاح');
  };

  const navigateToTab = (tab: AdminTab) => {
    const safeTab = resolveAuthorizedAdminTab(tab, hasActiveAdminPermission);
    setSelectedShopForDetail(null);
    setActiveTab(safeTab);
    setIsSidebarOpenMobile(false);
    // Ensure target group is expanded when navigating programmatically
    const targetMeta = getAdminTabMeta(safeTab);
    setCollapsedNavGroups((prev) => (prev[targetMeta.groupId] ? { ...prev, [targetMeta.groupId]: false } : prev));
  };

  return (
    <div className="dark min-h-screen bg-[#192730] text-[#FFFFFF] flex font-sans selection:bg-amber-500 selection:text-[#141E26] overflow-x-hidden">
      {toastMessage && (
        <div className="fixed top-5 left-1/2 -translate-x-1/2 z-70 px-5 py-3 bg-[#1D2B33] text-white text-xs font-black rounded-2xl shadow-2xl border border-amber-500/40 flex items-center gap-2.5 animate-in fade-in slide-in-from-top-3">
          <Sparkles className="w-4 h-4 text-amber-400" />
          <span>{toastMessage}</span>
        </div>
      )}

      {isSidebarOpenMobile && (
        <div 
          className="fixed inset-0 bg-black/78 z-40 lg:hidden"
          onClick={() => setIsSidebarOpenMobile(false)}
        />
      )}

      <aside className={`
        fixed lg:sticky top-0 right-0 z-50 h-[100dvh] w-72 bg-gradient-to-b from-[#1E2B33] via-[#1E2B33] to-[#141E26] border-l border-[#345E67] shadow-[0_0_40px_rgba(0,0,0,0.35)] flex flex-col justify-between transition-transform duration-200 ease-in-out shrink-0
        ${isSidebarOpenMobile ? 'translate-x-0' : 'translate-x-full lg:translate-x-0'}
      `}>
        <div className="min-h-0 flex flex-col flex-1">
          <div className="relative overflow-hidden p-4 sm:p-5 border-b border-[#345E67] flex items-center justify-between shrink-0 bg-[#0D1820]">
            <div aria-hidden="true" className="pointer-events-none absolute inset-0 atelier-silk-grid opacity-30" />
            <span
              aria-hidden="true"
              className="pointer-events-none absolute top-0 inset-x-6 h-[1.5px] bg-gradient-to-l from-transparent via-[#E08A3C]/65 to-transparent"
            />
            <div className="relative z-10 flex items-center gap-3 min-w-0">
              <div className="atelier-medallion w-10 h-10 rounded-2xl ghorzah-logo-box ghorzah-dark-logo border border-[#E08A3C]/45 shadow-[0_6px_16px_rgba(0,0,0,0.35)] flex items-center justify-center shrink-0">
                <TailorLogoMark className="w-6.5 h-6.5" isDark={true} />
              </div>
              <div className="min-w-0">
                <h2 className="text-sm sm:text-[15px] font-black text-white tracking-tight truncate">غرزة — الإدارة العليا</h2>
                <p className="text-[11px] font-semibold text-[#E08A3C] mt-0.5 truncate">
                  بوابة الحوكمة والتشغيل
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setIsSidebarOpenMobile(false)}
              className="relative z-10 lg:hidden w-10 h-10 rounded-xl flex items-center justify-center text-[#93A1AA] hover:text-white hover:bg-[#1E2B33] cursor-pointer transition-colors"
              aria-label="إغلاق القائمة"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          <nav className="p-3 space-y-2.5 overflow-y-auto flex-1 no-scrollbar text-xs" aria-label="التنقل الرئيسي للإدارة العليا">
            {navGroups.map((group, groupIdx) => {
              const hasActiveItem = group.items.some((item) => item.id === activeTab);
              const isCollapsed = Boolean(collapsedNavGroups[group.id]) && !hasActiveItem;
              return (
                <div
                  key={group.id}
                  className={`space-y-1 ${groupIdx > 0 ? 'pt-2 border-t border-[#22353E]/75' : ''}`}
                >
                  <button
                    type="button"
                    onClick={() => toggleNavGroup(group.id)}
                    aria-expanded={!isCollapsed}
                    className={`w-full px-2.5 py-1.5 rounded-lg flex items-center justify-between text-[11px] font-bold transition-colors cursor-pointer ${
                      hasActiveItem ? 'text-[#F0A85E]' : 'text-[#7F94A0] hover:text-[#D0DBE2]'
                    }`}
                  >
                    <span className="truncate">{group.title}</span>
                    <div className="flex items-center gap-1.5 shrink-0">
                      {isCollapsed && group.alertTotal > 0 && (
                        <span className="px-1.5 py-0.5 rounded-md bg-rose-500/20 text-rose-300 border border-rose-500/35 text-[10px] font-black tabular-nums leading-none">
                          {group.alertTotal}
                        </span>
                      )}
                      <ChevronDown
                        className={`w-3.5 h-3.5 transition-transform duration-150 ${
                          isCollapsed ? 'rotate-90 text-[#5C717D]' : ''
                        }`}
                      />
                    </div>
                  </button>

                  {!isCollapsed && (
                    <div className="space-y-0.5">
                      {group.items.map((item) => {
                        const Icon = TAB_ICON_MAP[item.id];
                        const isActive = activeTab === item.id;
                        const badgeClasses = isActive
                          ? 'bg-black/20 text-white border border-white/20'
                          : item.isAlertCount && item.alertTone === 'rose'
                          ? 'bg-rose-500/90 text-white'
                          : item.isAlertCount && item.alertTone === 'amber'
                          ? 'bg-[#B87542] text-white'
                          : item.isAlertCount && item.alertTone === 'sky'
                          ? 'bg-sky-500/90 text-white'
                          : 'bg-[#18262E] text-[#93A1AA] border border-[#2B3F48]';

                        return (
                          <button
                            key={item.id}
                            type="button"
                            onClick={() => navigateToTab(item.id)}
                            aria-current={isActive ? 'page' : undefined}
                            className={`group w-full flex items-center justify-between gap-2 px-3 py-2 min-h-[38px] rounded-xl text-xs transition-all duration-150 cursor-pointer ${
                              isActive
                                ? 'bg-gradient-to-l from-[#8A6B3E] via-[#7A5E36] to-[#634B2A] text-[#FFFDF8] font-bold border border-[#D9BE89]/40 shadow-[0_5px_14px_rgba(92,68,34,0.28),inset_0_1px_0_rgba(255,248,232,0.2)]'
                                : 'text-[#C5CDD2] font-bold hover:text-white hover:bg-[#1E2B33] border border-transparent hover:border-[#345E67]'
                            }`}
                          >
                            <div className="flex items-center gap-2.5 min-w-0">
                              <Icon
                                className={`w-4 h-4 shrink-0 transition-transform duration-150 ${
                                  isActive
                                    ? 'text-white'
                                    : 'text-[#E08A3C]/85 group-hover:text-[#F0A85E] group-hover:scale-105'
                                }`}
                              />
                              <span className="truncate">{item.label}</span>
                            </div>
                            {item.count !== null && item.count > 0 && (
                              <span
                                className={`px-1.5 py-0.5 rounded-md text-[10px] font-black tabular-nums leading-none shrink-0 ${badgeClasses}`}
                              >
                                {item.count}
                              </span>
                            )}
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              );
            })}
          </nav>
        </div>

        <div className="p-3.5 border-t border-[#345E67] space-y-2.5 bg-gradient-to-b from-[#1E2B33] to-[#141E26] shrink-0">
          {/* Active Admin Profile Card */}
          <div className="relative overflow-hidden p-2.5 rounded-2xl bg-[#192730] border border-[#345E67] atelier-luxe-frame flex items-center justify-between">
            <span
              aria-hidden="true"
              className="pointer-events-none absolute top-0 inset-x-5 h-[1px] bg-gradient-to-l from-transparent via-[#E08A3C]/45 to-transparent"
            />
            <div className="flex items-center gap-2.5 min-w-0">
              <RoleInsignia role={adminSession?.role || 'STAFF'} size="md" />
              <div className="min-w-0">
                <div className="text-xs font-bold text-white truncate">
                  {adminSession?.admin?.name || ROLE_LABELS[adminSession?.role || 'STAFF'].title}
                </div>
                <div className={`text-[10px] font-mono font-medium truncate ${
                  adminSession?.role === 'SUPER_ADMIN' ? 'text-[#F0A85E]' :
                  adminSession?.role === 'ADMIN' ? 'text-sky-400' : 'text-emerald-400'
                }`}>
                  {ROLE_LABELS[adminSession?.role || 'STAFF'].levelLabel}
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={handleSwitchRole}
              className="p-1.5 min-w-[34px] min-h-[34px] flex items-center justify-center text-[#93A1AA] hover:text-white hover:bg-[#22353E] rounded-lg transition-colors cursor-pointer"
              title="تبديل الدور الإداري"
            >
              <RotateCcw className="w-3.5 h-3.5 text-amber-400" />
            </button>
          </div>

          <PWAInstallButton variant="admin" />

          <div className="grid grid-cols-2 gap-2 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
            <Button
              variant="luxury"
              size="md"
              onClick={handleBackToMainApp}
              leftIcon={<ArrowRight className="w-3.5 h-3.5 stroke-[2.5]" />}
              className="!text-xs"
            >
              التطبيق
            </Button>
            <Button
              variant="outline"
              size="md"
              onClick={handleAdminLogout}
              leftIcon={<LogOut className="w-3.5 h-3.5" />}
              className="!text-xs hover:!bg-rose-950/40 hover:!text-rose-300 hover:!border-rose-500/40"
            >
              خروج
            </Button>
          </div>
        </div>
      </aside>

      <div className="flex-1 flex flex-col min-w-0">
        <header className="sticky top-0 z-30 bg-[#1E2B33]/92 backdrop-blur-md border-b border-[#345E67] px-3 sm:px-6 lg:px-7 py-2.5 relative">
          <span
            aria-hidden="true"
            className="pointer-events-none absolute bottom-0 inset-x-12 h-[1px] bg-gradient-to-l from-transparent via-[#E08A3C]/35 to-transparent"
          />
          {/* Calm 3-Zone Enterprise Top Bar */}
          <div className="flex items-center justify-between gap-2.5 sm:gap-4">
            {/* Zone 1: Mobile Drawer Trigger + Interactive Breadcrumb / Mobile Title */}
            <div className="flex items-center gap-2.5 min-w-0 flex-1 lg:flex-initial">
              <button
                type="button"
                onClick={() => setIsSidebarOpenMobile(true)}
                className="lg:hidden w-10 h-10 shrink-0 flex items-center justify-center bg-[#192730] hover:bg-[#22353E] text-[#F0A85E] rounded-xl border border-[#345E67] cursor-pointer transition-colors"
                aria-label="فتح القائمة الجانبية"
              >
                <Menu className="w-5 h-5" />
              </button>

              {/* Mobile Current Title */}
              <div className="lg:hidden min-w-0 flex-1">
                <h1 className="text-sm font-black text-white truncate">
                  {selectedShopForDetail
                    ? (shops.find((s) => s.id === selectedShopForDetail.id)?.name || selectedShopForDetail.name)
                    : activeTabMeta.label}
                </h1>
                <span className="text-[10px] font-bold text-[#93A1AA] block truncate">
                  {selectedShopForDetail ? 'ملف الورشة' : ROLE_LABELS[adminSession?.role || 'STAFF'].title}
                </span>
              </div>

              {/* Desktop Multi-level Interactive Breadcrumb */}
              <nav aria-label="مسار التنقل" className="hidden lg:flex items-center gap-1 text-xs min-w-0">
                {breadcrumbs.map((crumb, idx) => (
                  <React.Fragment key={`${crumb.label}-${idx}`}>
                    {idx > 0 && <ChevronRight className="w-3.5 h-3.5 text-[#516873] shrink-0 rotate-180" />}
                    {crumb.tab && !crumb.isCurrent ? (
                      <button
                        type="button"
                        onClick={() => navigateToTab(crumb.tab!)}
                        className="px-1.5 py-0.5 rounded-lg text-[#93A1AA] hover:text-[#F0A85E] hover:bg-[#192730] font-bold transition-colors cursor-pointer whitespace-nowrap"
                      >
                        {crumb.label}
                      </button>
                    ) : (
                      <span
                        className={`px-1.5 py-0.5 truncate whitespace-nowrap ${
                          crumb.isCurrent ? 'font-black text-white' : 'text-[#899EA9] font-semibold'
                        }`}
                      >
                        {crumb.label}
                      </span>
                    )}
                  </React.Fragment>
                ))}
              </nav>
            </div>

            {/* Zone 2: Single Unified Global Search Trigger (Desktop & Tablet) */}
            <button
              type="button"
              onClick={() => setIsCommandPaletteOpen(true)}
              className="group hidden md:flex items-center justify-between gap-3 flex-1 max-w-md px-3.5 py-2 min-h-[38px] rounded-xl bg-[#1E2B33] hover:bg-[#1E2B33] border border-[#345E67] hover:border-[#E08A3C]/50 shadow-[inset_0_1px_2px_rgba(0,0,0,0.3)] text-xs text-[#93A1AA] hover:text-[#D0DBE2] transition-all duration-150 cursor-pointer"
              aria-label="بحث شامل في المنصة"
            >
              <span className="flex items-center gap-2 truncate">
                <Search className="w-3.5 h-3.5 text-[#E08A3C] group-hover:scale-110 transition-transform shrink-0" />
                <span className="truncate">ابحث في الورش، الاشتراكات، المستخدمين، الفواتير، التذاكر...</span>
              </span>
              <kbd className="px-1.5 py-0.5 rounded-md bg-[#141E26] border border-[#345E67] shadow-[0_1px_0_rgba(255,255,255,0.08)] text-[10px] font-mono text-[#A9BCC7] shrink-0">
                ⌘K
              </kbd>
            </button>

            {/* Zone 3: Compact Utilities + Single Primary Contextual CTA */}
            <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
              {/* Mobile Unified Search Trigger */}
              <button
                type="button"
                onClick={() => setIsCommandPaletteOpen(true)}
                className="md:hidden w-10 h-10 flex items-center justify-center rounded-xl bg-[#192730] hover:bg-[#22353E] border border-[#345E67] text-[#D0DBE2] cursor-pointer transition-colors"
                aria-label="بحث شامل"
                title="بحث شامل"
              >
                <Search className="w-4 h-4 text-[#E08A3C]" />
              </button>

              {canAccessAdminTab('alerts', hasAdminPermission) && (
                <button
                  type="button"
                  onClick={() => navigateToTab('alerts')}
                  className={`relative w-10 h-10 sm:w-9 sm:h-9 flex items-center justify-center rounded-xl border cursor-pointer transition-all duration-150 ${
                    activeTab === 'alerts'
                      ? 'bg-gradient-to-b from-[#8A6B3E] to-[#6A502B] border-[#D9BE89]/42 text-[#FFFDF8] shadow-[0_4px_12px_rgba(92,68,34,0.3)]'
                      : 'bg-[#192730] hover:bg-[#22353E] border-[#345E67] hover:border-[#4A6570] text-[#D0DBE2]'
                  }`}
                  aria-label="التنبيهات"
                  title="مركز التنبيهات"
                >
                  <Bell className="w-4 h-4" />
                  {unresolvedAlertsCount > 0 && (
                    <span className="absolute -top-1 -right-1 min-w-[17px] h-[17px] px-1 rounded-md bg-rose-600 text-white text-[10px] font-black flex items-center justify-center tabular-nums leading-none shadow-sm">
                      {unresolvedAlertsCount}
                    </span>
                  )}
                </button>
              )}

              <button
                type="button"
                onClick={() => void handleGlobalRefresh()}
                className="hidden sm:flex w-9 h-9 items-center justify-center bg-[#192730] hover:bg-[#22353E] text-[#D0DBE2] hover:text-white rounded-xl border border-[#345E67] hover:border-[#4A6570] cursor-pointer transition-all duration-150"
                aria-label="تحديث البيانات"
                title="تحديث البيانات من الخادم"
              >
                <RefreshCw className="w-4 h-4 text-[#E08A3C]" />
              </button>

              <button
                type="button"
                onClick={handleManualLockSession}
                className="w-10 h-10 sm:w-9 sm:h-9 flex items-center justify-center bg-[#192730] hover:bg-[#22353E] text-[#E08A3C] hover:text-[#F0A85E] rounded-xl border border-[#345E67] hover:border-[#E08A3C]/45 cursor-pointer transition-all duration-150"
                aria-label="قفل الجلسة"
                title="قفل فوري للجلسة"
              >
                <Lock className="w-4 h-4" />
              </button>

              {hasAdminPermission('EDIT_WORKSHOPS') && (
                <Button
                  variant="luxury"
                  size="sm"
                  onClick={() => {
                    setShopToEdit(null);
                    setIsAddModalOpen(true);
                  }}
                  leftIcon={<Plus className="w-4 h-4 stroke-[2.5]" />}
                  className="min-h-[40px] sm:min-h-[36px] !px-2.5 sm:!px-3.5 whitespace-nowrap"
                  aria-label="إضافة ورشة جديدة"
                >
                  <span className="hidden sm:inline">إضافة ورشة</span>
                  <span className="sm:hidden">جديد</span>
                </Button>
              )}
            </div>
          </div>
        </header>

        <main className="flex-1 p-3.5 sm:p-6 lg:p-7 pb-24 md:pb-8 space-y-5 max-w-[1400px] w-full mx-auto">
          {/* Tablet Horizontal Quick-Navigation Strip (768px - 1023px only) */}
          <div className="hidden md:flex lg:hidden items-center gap-1.5 overflow-x-auto no-scrollbar pb-1 -mx-1 px-1">
            {navGroups.flatMap((g) => g.items).map((item) => {
              const Icon = TAB_ICON_MAP[item.id];
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => navigateToTab(item.id)}
                  className={`px-3 py-1.5 min-h-[38px] rounded-xl text-[11px] font-bold flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                    isActive
                      ? 'bg-[#B87542] text-white font-black'
                      : 'bg-[#1D2B33] text-[#C5CDD2] hover:text-white border border-[#334448]'
                  }`}
                >
                  <Icon className={`w-3.5 h-3.5 shrink-0 ${isActive ? 'text-white' : 'text-amber-400'}`} />
                  <span>{item.shortLabel}</span>
                  {item.count !== null && item.count > 0 && (
                    <span
                      className={`px-1.5 py-0.5 rounded text-[9px] font-black tabular-nums ${
                        isActive ? 'bg-white/20 text-white' : 'bg-[#22353E] text-amber-300'
                      }`}
                    >
                      {item.count}
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          {/* Active Role Status Notice */}
          {adminSession?.role !== 'SUPER_ADMIN' && (
            <div className="p-3.5 bg-amber-950/40 border border-amber-500/40 rounded-2xl flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 text-xs text-amber-200 animate-in fade-in">
              <div className="flex items-center gap-2.5">
                <ShieldAlert className="w-5 h-5 text-amber-400 shrink-0" />
                <div>
                  <span className="font-bold">أنت متصل حالياً بدور: </span>
                  <strong>{ROLE_LABELS[adminSession?.role || 'STAFF'].title} ({ROLE_LABELS[adminSession?.role || 'STAFF'].levelLabel})</strong>.
                  <span className="mr-1 text-amber-300/80">العمليات الإدارية محددة بدقة وفق المستوى الهرمي لهذا الدور.</span>
                </div>
              </div>
              <Button
                variant="luxury"
                size="sm"
                onClick={handleSwitchRole}
                leftIcon={<RotateCcw className="w-3.5 h-3.5" />}
                className="w-full sm:w-auto shrink-0"
              >
                تبديل الدور بكلمة مرور مستقلة
              </Button>
            </div>
          )}
          <LazyChunkErrorBoundary resetKey={selectedShopForDetail ? `shop-${selectedShopForDetail.id}` : activeTab} fallbackTitle="تعذر تحميل هذا القسم حالياً">
            <Suspense fallback={<AdminTabSkeleton />}>
              {selectedShopForDetail ? (
                <LazyWorkshopDetailView
                  shop={shops.find((s) => s.id === selectedShopForDetail.id) || selectedShopForDetail}
                  registeredAccounts={registeredAccounts}
                  adminActionLogs={adminActionLogs}
                  supportTickets={supportTickets}
                  financeLedger={financeLedger}
                  canEditWorkshops={canEditWorkshops}
                  canDeleteWorkshops={canDeleteWorkshops}
                  canArchiveWorkshops={canArchiveWorkshops}
                  canManageSubscriptions={canManageSubscriptions}
                  canManageShopFeatures={canManageShopFeatures}
                  canManageProductTypes={canManageProductTypes}
                  canSimulateWorkshop={canSimulateWorkshop}
                  canManageSupport={canManageSupport}
                  canExportBackups={canExportBackups}
                  onBack={() => setSelectedShopForDetail(null)}
                  onEditShop={(s) => {
                    setShopToEdit(s);
                    setIsAddModalOpen(true);
                  }}
                  onExtendShop={handleExtend}
                  onOpenCustomDays={(s) => {
                    setCustomDaysModalShop(s);
                    setCustomDaysMode('days');
                    setCustomDaysInput('30');
                    setCustomDateInput(s.subscriptionEndDate);
                    setSubscriptionActionReason('');
                    setCustomDaysError('');
                  }}
                  onOpenPlanModal={(s) => {
                    setPlanModalShop(s);
                    setSelectedNewPlanId(resolveNormalizedPlanKey(s));
                    setSubscriptionActionReason('');
                  }}
                  onOpenPermissionsModal={(s) => setSelectedShopForPermissions(s)}
                  onToggleShopActive={(s) => requestToggleShopActive(s.id, s.name, s.isActive !== false)}
                  onSimulateShop={handleSimulateShop}
                  onDeleteShop={(id, name) => requestDeleteShop(id, name)}
                  onUpdateShopFeatures={handleInlineShopFeaturesUpdate}
                  onUpdateProductTypes={handleUpdateShopProductTypes}
                  onExportSingleShop={handleExportSingleShopBackup}
                  onShopUpdatedFromServer={(updatedShop) => {
                    setShops((prev) => prev.map((s) => (s.id === updatedShop.id ? { ...s, ...updatedShop } : s)));
                    setSelectedShopForDetail(updatedShop);
                    void fetchServerAdminAuditLogs().then((logs) => {
                      if (logs) setAdminActionLogs(logs);
                    });
                  }}
                  onTicketCreated={(ticket) => setSupportTickets((prev) => [ticket, ...prev])}
                  onJumpToSupportTicket={(ticketId) => {
                    setSelectedShopForDetail(null);
                    setSelectedSupportTicketId(ticketId);
                    setActiveTab('support');
                  }}
                  getWhatsAppUrlForShop={getWhatsAppUrlForShop}
                  showToast={showToast}
                />
              ) : (
                <>
              {activeTab === 'dashboard' && (
              <LazyOverviewTab
                shops={shops}
                analytics={analytics}
                realOperationalMetrics={realOperationalMetrics}
                registeredAccountsCount={registeredAccounts.length}
                topWorkshopsLeaderboard={topWorkshopsLeaderboard}
                alerts={alerts}
                adminActionLogs={adminActionLogs}
                announcement={announcement}
                announcementTitle={announcementTitle}
                setAnnouncementTitle={setAnnouncementTitle}
                announcementMsg={announcementMsg}
                setAnnouncementMsg={setAnnouncementMsg}
                announcementType={announcementType}
                setAnnouncementType={setAnnouncementType}
                isAnnouncementActive={isAnnouncementActive}
                setIsAnnouncementActive={setIsAnnouncementActive}
                canEditWorkshops={canEditWorkshops}
                canSimulateWorkshop={canSimulateWorkshop}
                canPurgePlatform={canPurgePlatform}
                canManageSubscriptions={canManageSubscriptions}
                canManageAnnouncements={canManageAnnouncements}
                canExportBackups={canExportBackups}
                backupFileInputRef={backupFileInputRef}
                onImportBackupFileChange={handleImportBackupFileChange}
                onExportPlatformBackup={handleExportPlatformBackup}
                onOpenNewShop={() => {
                  setShopToEdit(null);
                  setIsAddModalOpen(true);
                }}
                onSelectTab={navigateToTab}
                onSetShopStatusFilter={setStatusFilter}
                onSetOrderStatusFilter={setOrderStatusFilter}
                onSimulateShop={handleSimulateShop}
                onInspectShop={setSelectedShopForDetail}
                onExtendShop={handleExtend}
                onSaveAnnouncement={handleSaveAnnouncement}
                getWhatsAppUrlForShop={getWhatsAppUrlForShop}
                firebaseUserEmail={firebaseUser?.email || null}
                isAdminCloudAuthorized={isAdminCloudAuthorized}
                isVaultSyncing={isVaultSyncing}
                onConnectGoogleCloud={handleConnectGoogleCloudVault}
                onSyncCloudVault={handleSyncCloudVaultNow}
                onDisconnectGoogleCloud={handleDisconnectGoogleCloud}
                securityOverview={securityOverview}
                confirmedSubscriptionRevenue={confirmedSubRevenue}
                pendingSubscriptionRevenue={pendingSubRevenue}
                openSupportTicketsCount={openTicketsCount}
                openSystemErrorsCount={openErrorsCount}
                serverHealthStatus={serverHealthStatus}
              />
            )}

            {activeTab === 'shops' && (
              <LazyShopsTab
                shops={shops}
                filteredShops={filteredShops}
                analytics={analytics}
                availableCities={availableCities}
                workshopStatsMap={workshopStatsMap}
                shopSearchQuery={shopSearchQuery}
                setShopSearchQuery={setShopSearchQuery}
                statusFilter={statusFilter}
                setStatusFilter={setStatusFilter}
                shopCityFilter={shopCityFilter}
                setShopCityFilter={setShopCityFilter}
                shopSortBy={shopSortBy}
                setShopSortBy={setShopSortBy}
                selectedShopIds={selectedShopIds}
                setSelectedShopIds={setSelectedShopIds}
                canEditWorkshops={canEditWorkshops}
                canDeleteWorkshops={canDeleteWorkshops}
                canManageSubscriptions={canManageSubscriptions}
                canSimulateWorkshop={canSimulateWorkshop}
                canExportBackups={canExportBackups}
                onOpenNewShop={() => {
                  setShopToEdit(null);
                  setIsAddModalOpen(true);
                }}
                onEditShop={(s) => {
                  setShopToEdit(s);
                  setIsAddModalOpen(true);
                }}
                onInspectShop={setSelectedShopForDetail}
                onOpenPermissions={(s) => setSelectedShopForPermissions(s)}
                onOpenCustomDays={(s) => {
                  setCustomDaysModalShop(s);
                  setCustomDaysMode('days');
                  setCustomDaysInput('30');
                  setCustomDateInput(s.subscriptionEndDate);
                  setCustomDaysError('');
                }}
                onSimulateShop={handleSimulateShop}
                onToggleSelectShop={toggleSelectShop}
                onRequestToggleShopActive={requestToggleShopActive}
                onRequestDeleteShop={requestDeleteShop}
                onBatchExtendSelected={handleBatchExtendSelected}
                onBatchToggleSelected={handleBatchToggleSelected}
                onBatchDeleteSelected={handleBatchDeleteSelected}
                onCopyShopCredentials={handleCopyShopCredentials}
                getWhatsAppUrlForShop={getWhatsAppUrlForShop}
                onInjectStressLoad={(shopId) => {
                  const s = shops.find((x) => x.id === shopId);
                  if (s) handleInjectStressLoad(s, 500);
                }}
                onResetStressLoad={(shopId) => {
                  const s = shops.find((x) => x.id === shopId);
                  if (s) handleResetStressLoad(s);
                }}
                showToast={showToast}
              />
            )}

            {activeTab === 'subscriptions' && (
              <LazySubscriptionsTab
                analytics={analytics}
                filteredSubscriptions={filteredSubscriptions}
                subSearchQuery={subSearchQuery}
                setSubSearchQuery={setSubSearchQuery}
                subStatusFilter={subStatusFilter}
                setSubStatusFilter={setSubStatusFilter}
                subPlanFilter={subPlanFilter}
                setSubPlanFilter={setSubPlanFilter}
                canManageSubscriptions={canManageSubscriptions}
                canExportBackups={canExportBackups}
                onAdjustSubscriptionDays={handleAdjustSubscriptionDays}
                onExtendShop={handleExtend}
                onOpenCustomDays={(s) => {
                  setCustomDaysModalShop(s);
                  setCustomDaysMode('days');
                  setCustomDaysInput('30');
                  setCustomDateInput(s.subscriptionEndDate);
                  setCustomDaysError('');
                }}
                onOpenPlanModal={(s) => {
                  setPlanModalShop(s);
                  setSelectedNewPlanId(resolveNormalizedPlanKey(s));
                }}
                onToggleAutoRenew={(shop) => handleToggleAutoRenew(shop.id, !shop.autoRenew)}
                onInspectShop={setSelectedShopForDetail}
                getWhatsAppUrlForShop={getWhatsAppUrlForShop}
                showToast={showToast}
              />
            )}

            {activeTab === 'users' && (
              <LazyUsersTab
                shops={shops}
                registeredAccounts={registeredAccounts}
                filteredUsers={filteredUsers}
                userSearchQuery={userSearchQuery}
                setUserSearchQuery={setUserSearchQuery}
                userRoleFilter={userRoleFilter}
                setUserRoleFilter={setUserRoleFilter}
                userShopFilter={userShopFilter}
                setUserShopFilter={setUserShopFilter}
                canEditUsers={canEditUsers}
                canExportBackups={canExportBackups}
                onOpenCreateUser={() => {
                  if (shops.length > 0 && !newUserShopId) setNewUserShopId(shops[0].id);
                  setIsCreateUserModalOpen(true);
                }}
                onEditUserPassword={(acc) => {
                  setEditingAccountPassword(acc);
                  setNewUserPassword('');
                }}
                onToggleUserActive={async (acc) => {
                  try {
                    const res = await toggleRegisteredAccountActiveConfirmed(acc.id);
                    if (!res.success || !res.accounts) {
                      showToast(res.error || 'تعذر تحديث حالة المستخدم على الخادم.');
                      return;
                    }
                    setRegisteredAccounts(res.accounts);
                    scheduleCloudVaultPush();
                    showToast(res.nextActive === false ? `تم إيقاف حساب "${acc.name}"` : `تم تفعيل حساب "${acc.name}"`);
                  } catch (err: any) {
                    showToast(err?.message || 'غير مصرح بتغيير حالة هذا الحساب');
                  }
                }}
                onRequestDeleteUser={requestDeleteUser}
                showToast={showToast}
              />
            )}

            {(activeTab === 'orders' || activeTab === 'inventory') && (
              <LazyOpsTab
                mode={activeTab}
                shops={shops}
                shopNameMap={shopNameMap}
                realOperationalMetrics={realOperationalMetrics}
                globalOrdersCount={globalOrders.length}
                filteredGlobalOrders={filteredGlobalOrders}
                orderSearchQuery={orderSearchQuery}
                setOrderSearchQuery={setOrderSearchQuery}
                orderWorkshopFilter={orderWorkshopFilter}
                setOrderWorkshopFilter={setOrderWorkshopFilter}
                orderStatusFilter={orderStatusFilter}
                setOrderStatusFilter={setOrderStatusFilter}
                globalFabricsCount={globalFabrics.length}
                filteredGlobalFabrics={filteredGlobalFabrics}
                inventorySearchQuery={inventorySearchQuery}
                setInventorySearchQuery={setInventorySearchQuery}
                inventoryWorkshopFilter={inventoryWorkshopFilter}
                setInventoryWorkshopFilter={setInventoryWorkshopFilter}
                inventoryStockFilter={inventoryStockFilter}
                setInventoryStockFilter={setInventoryStockFilter}
                canExportBackups={canExportBackups}
                showToast={showToast}
              />
            )}

            {activeTab === 'analytics' && (
              <LazyAnalyticsTab
                analytics={analytics}
                realOperationalMetrics={realOperationalMetrics}
                thobeShopsCount={thobeShopsCount}
                registeredAccountsCount={registeredAccounts.length}
                shops={shops}
                orders={globalOrders}
                workshopStatsMap={workshopStatsMap}
                topWorkshopsLeaderboard={topWorkshopsLeaderboard}
                canExportBackups={canExportBackups}
                showToast={showToast}
              />
            )}

            {(activeTab === 'alerts' || activeTab === 'logs' || activeTab === 'admins' || activeTab === 'settings') && (
              <LazyGovernanceTab
                mode={activeTab}
                onSelectTab={navigateToTab}
                backupFileInputRef={backupFileInputRef}
                onImportBackupFileChange={handleImportBackupFileChange}
                onExportPlatformBackup={handleExportPlatformBackup}
                shops={shops}
                alerts={alerts}
                filteredAlerts={filteredAlerts}
                alertSeverityFilter={alertSeverityFilter}
                setAlertSeverityFilter={setAlertSeverityFilter}
                adminActionLogs={adminActionLogs}
                filteredActionLogs={filteredActionLogs}
                logSearchQuery={logSearchQuery}
                setLogSearchQuery={setLogSearchQuery}
                logActionFilter={logActionFilter}
                setLogActionFilter={setLogActionFilter}
                onClearAdminActionLogs={() => {
                  clearAdminActionLogs();
                  setAdminActionLogs([]);
                  showToast('تم مسح سجل العمليات الإدارية');
                }}
                adminSession={adminSession}
                adminAccountsList={adminAccountsList}
                canManageSubscriptions={canManageSubscriptions}
                canManageSettings={canManageSettings}
                canManageAdmins={canManageAdmins}
                canPurgePlatform={canPurgePlatform}
                canExportBackups={canExportBackups}
                onInspectShop={setSelectedShopForDetail}
                onExtendShop={handleExtend}
                getWhatsAppUrlForShop={getWhatsAppUrlForShop}
                executeSensitiveAction={executeSensitiveAction}
                showToast={showToast}
                currentMasterGatePassInput={currentMasterGatePassInput}
                setCurrentMasterGatePassInput={setCurrentMasterGatePassInput}
                newMasterGatePassInput={newMasterGatePassInput}
                setNewMasterGatePassInput={setNewMasterGatePassInput}
                confirmMasterGatePassInput={confirmMasterGatePassInput}
                setConfirmMasterGatePassInput={setConfirmMasterGatePassInput}
                masterGateUpdateSuccess={masterGateUpdateSuccess}
                masterGateUpdateError={masterGateUpdateError}
                onChangeMasterGatePassword={handleChangeMasterGatePassword}
                roleToUpdatePassword={roleToUpdatePassword}
                setRoleToUpdatePassword={setRoleToUpdatePassword}
                roleFactorToUpdate={roleFactorToUpdate}
                setRoleFactorToUpdate={setRoleFactorToUpdate}
                newRoleFactorValue={newRoleFactorValue}
                setNewRoleFactorValue={setNewRoleFactorValue}
                confirmRoleFactorValue={confirmRoleFactorValue}
                setConfirmRoleFactorValue={setConfirmRoleFactorValue}
                roleFactorSuccess={roleFactorSuccess}
                roleFactorError={roleFactorError}
                clearRoleFactorFeedback={() => {
                  setRoleFactorSuccess('');
                  setRoleFactorError('');
                }}
                onChangeRoleFactor={handleChangeRoleFactor}
                newAdminPin={newAdminPin}
                setNewAdminPin={setNewAdminPin}
                confirmAdminPin={confirmAdminPin}
                setConfirmAdminPin={setConfirmAdminPin}
                onChangeAdminPin={handleChangeAdminPin}
                pinRequired={pinRequired}
                hasPinConfigured={hasPinConfigured}
                isTogglingPinRequired={isTogglingPinRequired}
                onTogglePinRequired={handleTogglePinRequired}
                newMasterKey={newMasterKey}
                setNewMasterKey={setNewMasterKey}
                onGenerateRandomKey={handleGenerateRandomKey}
                onChangeMasterKey={handleChangeMasterKey}
                inactivityMinutes={inactivityMinutes}
                inactivitySaveSuccess={inactivitySaveSuccess}
                onUpdateInactivityMinutes={handleUpdateInactivityMinutes}
                onManualLockSession={handleManualLockSession}
                onClearLockouts={handleClearLockouts}
                onResetDefaults={handleResetDefaults}
                onPurgePlatform={requestPurgePlatform}
                onOpenNewAdminModal={() => {
                  setEditingAdminAccount(null);
                  setNewAdminName('');
                  setNewAdminUsername('');
                  setNewAdminEmail('');
                  setNewAdminPhone('');
                  setNewAdminRole('STAFF');
                  setNewAdminPermissions([...ROLE_DEFAULT_PERMISSIONS.STAFF]);
                  setNewAdminCustomPassword('');
                  setClearCustomPassword(false);
                  setIsNewAdminModalOpen(true);
                }}
                onEditAdminAccount={(acc) => {
                  setEditingAdminAccount(acc);
                  setNewAdminName(acc.name);
                  setNewAdminUsername(acc.username);
                  setNewAdminEmail(acc.email);
                  setNewAdminPhone(acc.phone || '');
                  setNewAdminRole(acc.role);
                  setNewAdminPermissions(
                    acc.role === 'SUPER_ADMIN'
                      ? [...ALL_ADMIN_PERMISSIONS]
                      : [...(acc.permissions || ROLE_DEFAULT_PERMISSIONS[acc.role] || [])]
                  );
                  setNewAdminCustomPassword('');
                  setClearCustomPassword(false);
                  setIsNewAdminModalOpen(true);
                }}
                onToggleAdminAccountActive={async (id, nextActive) => {
                  const res = await updateAdminAccountOnServer(id, { isActive: nextActive });
                  if (res.success) {
                    setAdminAccountsList(getAdminAccounts());
                    showToast(nextActive ? 'تم تنشيط الحساب الإداري' : 'تم تعليق الحساب الإداري');
                  } else if (res.isNetworkError) {
                    try {
                      updateAdminAccount(id, { isActive: nextActive });
                      setAdminAccountsList(getAdminAccounts());
                      showToast(nextActive ? 'تم تنشيط الحساب الإداري (محلياً)' : 'تم تعليق الحساب الإداري (محلياً)');
                    } catch (err: any) {
                      showToast(err?.message || 'تعذر تحديث حالة الحساب');
                    }
                  } else {
                    showToast(res.error || 'مرفوض من الخادم: تعذر تحديث حالة الحساب الإداري');
                  }
                }}
                onDeleteAdminAccount={async (id) => {
                  const res = await deleteAdminAccountOnServer(id);
                  if (res.success) {
                    setAdminAccountsList(getAdminAccounts());
                    showToast('تم حذف الحساب الإداري بنجاح');
                  } else if (res.isNetworkError) {
                    try {
                      deleteAdminAccount(id);
                      setAdminAccountsList(getAdminAccounts());
                      showToast('تم حذف الحساب الإداري (محلياً)');
                    } catch (err: any) {
                      showToast(err?.message || 'تعذر حذف الحساب الإداري');
                    }
                  } else {
                    showToast(res.error || 'مرفوض من الخادم: تعذر حذف الحساب الإداري');
                  }
                }}
                portalPasscodeInput={portalPasscodeInput}
                setPortalPasscodeInput={setPortalPasscodeInput}
                portalPassUpdateSuccess={portalPassUpdateSuccess}
                portalPassUpdateError={portalPassUpdateError}
                hasCustomPortalPasscode={hasCustomPortalPasscode}
                onSavePortalPasscode={handleSavePortalPasscode}
                onClearPortalPasscode={handleClearPortalPasscode}
                envSecurityStatus={envSecurityStatus}
                firebaseUserEmail={firebaseUser?.email || null}
                isAdminCloudAuthorized={isAdminCloudAuthorized}
                isVaultSyncing={isVaultSyncing}
                onConnectGoogleCloud={handleConnectGoogleCloudVault}
                onSyncCloudVault={handleSyncCloudVaultNow}
                onDisconnectGoogleCloud={handleDisconnectGoogleCloud}
                securityOverview={securityOverview}
                isLoadingSecurityOverview={isLoadingSecurityOverview}
                isSavingSecurityPolicy={isSavingSecurityPolicy}
                isRevokingSessions={isRevokingSessions}
                onRefreshSecurityOverview={() => void handleRefreshSecurityOverview()}
                onUpdateSecurityPolicy={handleUpdateSecurityPolicy}
                onRevokeAllSessions={handleRevokeAllSessions}
                onExportSecuritySnapshot={handleExportSecuritySnapshot}
                alertTriageMap={alertTriageMap}
                onUpdateAlertTriage={(alertId, st) => void handleUpdateAlertTriage(alertId, st)}
                passkeysList={passkeysList}
                recoveryCodesCount={recoveryCodesCount}
                hasRecoveryCodes={hasRecoveryCodes}
                latestRecoveryCodes={latestRecoveryCodes}
                isBusyPasskey={isBusyPasskey}
                isRegeneratingRecovery={isRegeneratingRecovery}
                onRegisterAdminPasskey={handleRegisterAdminPasskey}
                onRemoveAdminPasskey={handleRemoveAdminPasskey}
                onRegenerateRecoveryCodes={handleRegenerateRecoveryCodes}
                onDismissLatestRecoveryCodes={() => setLatestRecoveryCodes([])}
              />
            )}

            {activeTab === 'features' && (
              <LazyFeaturesControlTab
                shops={shops}
                canManageShopFeatures={canManageShopFeatures}
                canManageProductTypes={canManageProductTypes}
                onUpdateShopFeatures={handleInlineShopFeaturesUpdate}
                onUpdateShopProductTypes={handleUpdateShopProductTypes}
                onBatchAppliedFromServer={(updatedShops) => {
                  setShops((prev) => {
                    const map = new Map(updatedShops.map((u) => [u.id, u]));
                    return prev.map((s) => (map.has(s.id) ? { ...s, ...map.get(s.id)! } : s));
                  });
                  void fetchServerAdminAuditLogs().then((logs) => {
                    if (logs) setAdminActionLogs(logs);
                  });
                }}
                onInspectShop={setSelectedShopForDetail}
                showToast={showToast}
              />
            )}

            {activeTab === 'finance' && (
              <LazyFinanceControlTab
                shops={shops}
                ledgerEntries={financeLedger}
                plans={platformPlans}
                estimatedMRR={analytics.estimatedMRR}
                canManageFinance={canManageFinance}
                canManageSubscriptions={canManageSubscriptions}
                isLoading={isLoadingEnterpriseModule}
                onRefresh={async () => {
                  setIsLoadingEnterpriseModule(true);
                  await ensureAdminServerSessionBridged();
                  const [ledRes, plRes] = await Promise.all([fetchFinanceLedgerApi(), fetchPlatformPlansApi()]);
                  if (ledRes.success && ledRes.data) setFinanceLedger(ledRes.data);
                  if (plRes.success && plRes.data) setPlatformPlans(plRes.data);
                  if (ledRes.success || plRes.success) {
                    showToast('تم تحديث البيانات المالية وباقات المنصة.');
                  } else {
                    showToast(ledRes.error || plRes.error || 'تعذر تحديث البيانات المالية حالياً.');
                  }
                  setIsLoadingEnterpriseModule(false);
                }}
                onLedgerUpserted={(entry) => {
                  setFinanceLedger((prev) => {
                    const exists = prev.some((x) => x.id === entry.id);
                    return exists ? prev.map((x) => (x.id === entry.id ? entry : x)) : [entry, ...prev];
                  });
                }}
                onPlanUpserted={(plan) => {
                  setPlatformPlans((prev) => {
                    const exists = prev.some((x) => x.id === plan.id);
                    return exists ? prev.map((x) => (x.id === plan.id ? plan : x)) : [...prev, plan];
                  });
                }}
                showToast={showToast}
              />
            )}

            {activeTab === 'support' && (
              <LazySupportCenterTab
                tickets={supportTickets}
                shops={shops}
                adminAccounts={adminAccountsList}
                canManageSupport={canManageSupport}
                isLoading={isLoadingEnterpriseModule}
                selectedTicketId={selectedSupportTicketId}
                onSelectTicketId={setSelectedSupportTicketId}
                onRefresh={async () => {
                  setIsLoadingEnterpriseModule(true);
                  await ensureAdminServerSessionBridged();
                  const r = await fetchSupportTicketsApi();
                  if (r.success && r.data) {
                    setSupportTickets(r.data);
                    showToast('تم تحديث تذاكر الدعم الفني.');
                  } else {
                    showToast(r.error || 'تعذر جلب تذاكر الدعم حالياً.');
                  }
                  setIsLoadingEnterpriseModule(false);
                }}
                onTicketUpserted={(ticket) => {
                  setSupportTickets((prev) => {
                    const exists = prev.some((x) => x.id === ticket.id);
                    return exists ? prev.map((x) => (x.id === ticket.id ? ticket : x)) : [ticket, ...prev];
                  });
                }}
                onInspectShop={setSelectedShopForDetail}
                showToast={showToast}
              />
            )}

            {activeTab === 'monitoring' && (
              <LazyMonitoringTab
                snapshot={monitoringSnapshot}
                isLoading={isLoadingEnterpriseModule}
                canManageSettings={canManageSettings}
                onRefresh={async () => {
                  setIsLoadingEnterpriseModule(true);
                  await ensureAdminServerSessionBridged();
                  const r = await fetchMonitoringSnapshotApi();
                  if (r.success && r.data) {
                    setMonitoringSnapshot(r.data);
                    showToast('تم تحديث قراءات المراقبة الحية بنجاح.');
                  } else {
                    showToast(r.error || 'تعذر قراءة بيانات المراقبة من الخادم حالياً.');
                  }
                  setIsLoadingEnterpriseModule(false);
                }}
                onErrorRecordUpdated={(rec) => {
                  setMonitoringSnapshot((prev) =>
                    prev
                      ? { ...prev, errors: prev.errors.map((e) => (e.id === rec.id ? rec : e)) }
                      : prev
                  );
                }}
                showToast={showToast}
              />
            )}

            {activeTab === 'global_settings' && (
              <LazyGlobalSettingsTab
                settings={globalPlatformSettings}
                syncSource={globalSettingsSource}
                canManageSettings={canManageSettings}
                canManageAnnouncements={canManageAnnouncements}
                announcement={announcement}
                announcementTitle={announcementTitle}
                setAnnouncementTitle={setAnnouncementTitle}
                announcementMsg={announcementMsg}
                setAnnouncementMsg={setAnnouncementMsg}
                announcementType={announcementType}
                setAnnouncementType={setAnnouncementType}
                isAnnouncementActive={isAnnouncementActive}
                setIsAnnouncementActive={setIsAnnouncementActive}
                onSaveAnnouncement={handleSaveAnnouncement}
                isLoading={isLoadingEnterpriseModule}
                onRefresh={async () => {
                  setIsLoadingEnterpriseModule(true);
                  await ensureAdminServerSessionBridged();
                  const r = await fetchGlobalPlatformSettingsApi();
                  if (r.success && r.data) {
                    setGlobalPlatformSettings(r.data);
                    setGlobalSettingsSource('server');
                    showToast('تمت مزامنة إعدادات المنصة من الخادم بنجاح.');
                  } else {
                    setGlobalSettingsSource('local');
                    showToast(r.error || 'تعذر الاتصال بالخادم حالياً — تعرض الشاشة النسخة المحفوظة محلياً.');
                  }
                  setIsLoadingEnterpriseModule(false);
                }}
                onSettingsSaved={(next, persistedTo) => {
                  setGlobalPlatformSettings(next);
                  if (persistedTo) setGlobalSettingsSource(persistedTo);
                }}
                showToast={showToast}
              />
            )}
                </>
              )}
            </Suspense>
          </LazyChunkErrorBoundary>
        </main>

        {/* Compact Thumb-Friendly Mobile Bottom Dock (<768px only) */}
        <nav
          aria-label="التنقل السريع للجوال"
          className="md:hidden fixed bottom-0 inset-x-0 z-30 bg-[#0D1820]/94 backdrop-blur-md border-t border-[#345E67] shadow-[0_-8px_24px_rgba(0,0,0,0.35)] px-2 pt-1.5 pb-[max(0.45rem,env(safe-area-inset-bottom))]"
        >
          <div className="grid grid-cols-5 gap-1">
            {(
              [
                { id: 'dashboard' as AdminTab, label: 'القيادة', icon: LayoutGrid },
                { id: 'shops' as AdminTab, label: 'الورش', icon: Building2 },
                { id: 'subscriptions' as AdminTab, label: 'الاشتراكات', icon: CreditCard },
                { id: 'support' as AdminTab, label: 'الدعم', icon: LifeBuoy }
              ] as const
            )
              .filter((item) => canAccessAdminTab(item.id, hasAdminPermission))
              .map((item) => {
                const Icon = item.icon;
                const isActive = !selectedShopForDetail && activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => navigateToTab(item.id)}
                    className={`relative flex flex-col items-center justify-center py-1.5 rounded-xl text-[10px] font-bold transition-all duration-150 cursor-pointer ${
                      isActive
                        ? 'text-[#F0A85E] bg-[#1E2B33] border border-[#E08A3C]/30'
                        : 'text-[#93A1AA] hover:text-white border border-transparent'
                    }`}
                  >
                    {isActive && (
                      <span
                        aria-hidden="true"
                        className="absolute top-0 w-5 h-[2px] rounded-full bg-[#E08A3C]"
                      />
                    )}
                    <Icon className="w-4 h-4 mb-0.5" />
                    <span className="truncate">{item.label}</span>
                  </button>
                );
              })}
            <button
              type="button"
              onClick={() => setIsSidebarOpenMobile(true)}
              className="flex flex-col items-center justify-center py-1.5 rounded-xl text-[10px] font-bold text-[#93A1AA] hover:text-white border border-transparent transition-colors cursor-pointer"
            >
              <Menu className="w-4 h-4 mb-0.5" />
              <span>الأقسام</span>
            </button>
          </div>
        </nav>
      </div>

      {isAddModalOpen && (
        <Suspense fallback={null}>
          <LazyAdminShopModal
            isOpen={isAddModalOpen}
            onClose={() => {
              setIsAddModalOpen(false);
              setShopToEdit(null);
            }}
            onSave={handleSaveShop}
            shopToEdit={shopToEdit}
          />
        </Suspense>
      )}

      {/* Audited Impersonation (Simulation) Authorization Modal */}
      <ModalShell
        isOpen={Boolean(simModalShop)}
        onClose={() => setSimModalShop(null)}
        title={`توثيق الدخول الإداري للورشة: ${simModalShop?.name || ''}`}
        subtitle="يتم تسجيل كل جلسة دخول إداري بالمنفّذ والوضع والسبب في سجل التدقيق المركزي"
        icon={<Eye className="w-5 h-5 text-amber-400" />}
        headerTone="navy"
        size="md"
        panelClassName="dark"
        bodyClassName="p-4 sm:p-6 space-y-4"
        footer={
          <div className="flex items-center justify-end gap-2 w-full">
            <Button variant="outline" size="md" onClick={() => setSimModalShop(null)}>
              إلغاء
            </Button>
            <Button
              type="submit"
              form="kh-audited-sim-form"
              variant="luxury"
              size="md"
              loading={isStartingSim}
              leftIcon={<ShieldCheck className="w-4 h-4" />}
            >
              تأكيد وبدء الجلسة الموثّقة
            </Button>
          </div>
        }
      >
        <form id="kh-audited-sim-form" onSubmit={(e) => void handleConfirmAuditedSimulation(e)} className="space-y-4 text-xs">
          <div className="space-y-2">
            <label className="block font-bold text-[#C5CDD2]">وضع الدخول الإداري:</label>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <OptionTile
                selected={simModeInput === 'readonly'}
                tone="amber"
                onClick={() => setSimModeInput('readonly')}
                className="p-3 text-right"
              >
                <div className="font-black text-white">معاينة قراءة فقط (موصى به)</div>
                <div className="text-[11px] text-[#93A1AA] mt-1">
                  استعراض واجهة الورشة وتشخيص المشكلات دون تعديل حسابات الموظفين.
                </div>
              </OptionTile>
              <OptionTile
                selected={simModeInput === 'authorized_support'}
                tone="amber"
                onClick={() => setSimModeInput('authorized_support')}
                className="p-3 text-right"
              >
                <div className="font-black text-white">دعم فني مفوّض</div>
                <div className="text-[11px] text-[#93A1AA] mt-1">
                  تنفيذ إجراءات مساعدة فنية مفوّضة من مالك الورشة مع توثيق كامل.
                </div>
              </OptionTile>
            </div>
          </div>

          <div>
            <label className="block font-bold text-[#C5CDD2] mb-1.5">سبب الدخول الإداري (إلزامي للتدقيق) *</label>
            <textarea
              rows={3}
              required
              value={simReasonInput}
              onChange={(e) => setSimReasonInput(e.target.value)}
              placeholder="مثال: متابعة تذكرة دعم رقم TKT-... للتحقق من إعدادات وحدة الأثواب..."
              className="kh-input resize-none"
              autoFocus
            />
          </div>
        </form>
      </ModalShell>

      {selectedShopForPermissions && (
        <Suspense fallback={null}>
          <LazyAdminShopPermissionsModal
            isOpen={Boolean(selectedShopForPermissions)}
            onClose={() => setSelectedShopForPermissions(null)}
            shop={shops.find(s => s.id === selectedShopForPermissions.id) || selectedShopForPermissions}
        onSaveAllChanges={({ shopId, features: feat, quotas, customEndDate: newDate, suspension }) => {
          const targetShop = shops.find(s => s.id === shopId);
          const sName = targetShop?.name || shopId;
          const needsPin = Boolean(newDate || (suspension && suspension.suspend));

          if (!needsPin) {
            try {
              if (feat) {
                const updated = updateShopFeatures(shopId, feat);
                setShops(updated);
              }
              if (quotas && hasAdminPermission('MANAGE_SHOP_FEATURES')) {
                const updated = updateShopQuotas(shopId, quotas);
                setShops(updated);
              }
              if (suspension && !suspension.suspend) {
                const updated = setShopSuspension(shopId, false, suspension.reason);
                setShops(updated);
              }
              setAdminActionLogs(getAdminActionLogs());
              scheduleCloudVaultPush();
              showToast('تم حفظ الصلاحيات والحصص والإعدادات بنجاح');
            } catch (err: any) {
              showToast(err?.message || 'تعذر حفظ الصلاحيات');
            }
            return false;
          }

          executeSensitiveAction({
            id: `perm-batch-${shopId}-${Date.now()}`,
            title: suspension?.suspend
              ? `تجميد المشغل وحفظ التعديلات: ${sName}`
              : `تعديل موعد انتهاء اشتراك وحفظ الصلاحيات: ${sName}`,
            description: suspension?.suspend
              ? `سيتم تعليق المشغل (${sName}) وحفظ كافة الصلاحيات${newDate ? ` وتحديث تاريخ الانتهاء إلى (${newDate})` : ''}.`
              : `سيتم تعيين تاريخ انتهاء اشتراك المشغل (${sName}) إلى (${newDate}) وحفظ الصلاحيات المحددة.`,
            actionType: suspension?.suspend ? 'TOGGLE_SHOP_ACTIVE' : 'MANAGE_SUBSCRIPTIONS',
            requiredPermission: suspension?.suspend ? 'EDIT_WORKSHOPS' : 'MANAGE_SUBSCRIPTIONS',
            severity: suspension?.suspend ? 'high' : 'medium',
            requiresPin: true,
            targetName: sName,
            targetId: shopId,
            confirmText: 'تأكيد وحفظ التعديلات'
          }, () => {
            if (feat && hasAdminPermission('MANAGE_SHOP_FEATURES')) {
              updateShopFeatures(shopId, feat);
            }
            if (quotas && hasAdminPermission('MANAGE_SHOP_FEATURES')) {
              updateShopQuotas(shopId, quotas);
            }
            if (newDate && hasAdminPermission('MANAGE_SUBSCRIPTIONS')) {
              setShopSubscriptionCustomDate(shopId, newDate);
            }
            if (suspension && hasAdminPermission('EDIT_WORKSHOPS')) {
              setShopSuspension(shopId, suspension.suspend, suspension.reason);
            }
            setShops(getAdminShops());
            setAdminActionLogs(getAdminActionLogs());
            setSelectedShopForPermissions(null);
            scheduleCloudVaultPush();
            showToast('تم اعتماد وحفظ كافة الصلاحيات والتعديلات بنجاح');
          });
          return true;
        }}
        onUpdateQuotas={(id, quotas) => {
          try {
            const updated = updateShopQuotas(id, quotas);
            setShops(updated);
            scheduleCloudVaultPush();
            showToast('تم حفظ حدود الاستخدام');
          } catch (err: any) {
            showToast(err?.message || 'تعذر حفظ حدود الاستخدام');
          }
        }}
        onUpdateFeatures={(id, feat) => {
          try {
            const updated = updateShopFeatures(id, feat);
            setShops(updated);
            scheduleCloudVaultPush();
            showToast('تم حفظ الصلاحيات');
          } catch (err: any) {
            showToast(err?.message || 'تعذر حفظ الصلاحيات');
          }
        }}
        onUpdateCustomDate={(id, date) => {
          const targetShop = shops.find(s => s.id === id);
          const sName = targetShop?.name || id;
          executeSensitiveAction({
            id: `sub-date-${id}`,
            title: `تعديل موعد انتهاء اشتراك: ${sName}`,
            description: `سيتم تعيين الموعد النهائي لاشتراك المشغل إلى تاريخ (${date}).`,
            actionType: 'MANAGE_SUBSCRIPTIONS',
            requiredPermission: 'MANAGE_SUBSCRIPTIONS',
            severity: 'medium',
            requiresPin: true,
            targetName: sName,
            targetId: id,
            confirmText: 'حفظ الموعد الجديد'
          }, () => {
            const updated = setShopSubscriptionCustomDate(id, date);
            setShops(updated);
            showToast(`تم تحديث موعد الاشتراك: ${date}`);
          });
        }}
        onUpdateSuspension={(id, susp, reason) => {
          const targetShop = shops.find(s => s.id === id);
          const sName = targetShop?.name || id;
          if (susp) {
            executeSensitiveAction({
              id: `suspend-shop-${id}`,
              title: `تعليق وتجميد نشاط مشغل: ${sName}`,
              description: `سيتم تعليق هذا المشغل وحظر وصول موظفيه للنظام فوراً. سبب التعليق: ${reason || 'غير محدد'}.`,
              actionType: 'TOGGLE_SHOP_ACTIVE',
              requiredPermission: 'EDIT_WORKSHOPS',
              severity: 'high',
              requiresPin: true,
              targetName: sName,
              targetId: id,
              confirmText: 'تأكيد تجميد المشغل'
            }, () => {
              const updated = setShopSuspension(id, susp, reason);
              setShops(updated);
              showToast('تم تعليق المشغل بنجاح');
            });
          } else {
            try {
              const updated = setShopSuspension(id, susp, reason);
              setShops(updated);
              showToast('تم استئناف تفعيل المشغل');
            } catch (err: any) {
              showToast(err?.message || 'تعذر تفعيل المشغل');
            }
          }
        }}
        onResetShopOrders={(id) => {
          const targetShop = shops.find(s => s.id === id);
          const sName = targetShop?.name || id;
          executeSensitiveAction({
            id: `reset-orders-${id}`,
            title: `تصفير سجل طلبيات مشغل: ${sName}`,
            description: 'تحذير أمني شديد: سيتم مسح وتصفير كافة سجلات الطلبيات والمقاسات التاريخية المرتبطة بهذا المشغل نهائياً. لا يمكن التراجع عن هذا الإجراء.',
            actionType: 'RESET_ORDERS',
            requiredPermission: 'EDIT_WORKSHOPS',
            severity: 'critical',
            requiresPin: true,
            targetName: sName,
            targetId: id,
            confirmText: 'تأكيد تصفير الطلبيات'
          }, () => {
            resetShopOrdersOnly(id);
            setAdminActionLogs(getAdminActionLogs());
            showToast('تم تصفير طلبيات المشغل بنجاح');
          });
        }}
          />
        </Suspense>
      )}

      {/* Create / Edit Admin Account Modal */}
      <ModalShell
        isOpen={isNewAdminModalOpen}
        onClose={() => {
          setIsNewAdminModalOpen(false);
          setEditingAdminAccount(null);
        }}
        title={editingAdminAccount ? `تعديل صلاحيات وحساب: ${editingAdminAccount.name}` : 'إضافة حساب إداري جديد'}
        subtitle={
          editingAdminAccount
            ? 'تحديث الدور، تفويض الصلاحيات الـ 16 بدقة، أو تعيين كلمة مرور مخصصة'
            : 'إنشاء حساب إداري وتفويض صلاحياته الـ 16 بدقة'
        }
        icon={<ShieldCheck className="w-5 h-5 text-amber-400" />}
        headerTone="navy"
        size="lg"
        mobileFullScreen
        panelClassName="dark"
        bodyClassName="p-3.5 sm:p-6 space-y-4"
        footer={
          <div className="flex flex-wrap items-center justify-end gap-2.5 w-full">
            <Button
              variant="outline"
              size="md"
              onClick={() => {
                setIsNewAdminModalOpen(false);
                setEditingAdminAccount(null);
              }}
            >
              إلغاء
            </Button>
            <Button
              type="submit"
              form="kh-new-admin-form"
              variant="luxury"
              size="md"
              loading={isSavingAdminAccount}
              disabled={isSavingAdminAccount}
              leftIcon={<Check className="w-4 h-4 stroke-[3]" />}
            >
              {editingAdminAccount ? 'حفظ التعديلات والصلاحيات' : 'حفظ وتفعيل الحساب الإداري'}
            </Button>
          </div>
        }
      >
        <form
          id="kh-new-admin-form"
          onSubmit={async (e) => {
            e.preventDefault();
            if (!newAdminName.trim() || !newAdminUsername.trim() || !newAdminEmail.trim()) {
              showToast('يرجى ملء جميع الحقول المطلوبة');
              return;
            }
            if (newAdminCustomPassword.trim() && newAdminCustomPassword.trim().length < 4) {
              showToast('كلمة المرور المخصصة يجب أن تكون 4 خانات على الأقل');
              return;
            }
            setIsSavingAdminAccount(true);
            try {
              const effectivePerms = newAdminRole === 'SUPER_ADMIN'
                ? [...ALL_ADMIN_PERMISSIONS]
                : newAdminPermissions;

              if (editingAdminAccount) {
                const res = await updateAdminAccountOnServer(editingAdminAccount.id, {
                  name: newAdminName.trim(),
                  email: newAdminEmail.trim().toLowerCase(),
                  phone: newAdminPhone.trim() || undefined,
                  role: newAdminRole,
                  permissions: effectivePerms,
                  ...(newAdminCustomPassword.trim() ? { password: newAdminCustomPassword.trim() } : {}),
                  ...(clearCustomPassword ? { clearCustomPassword: true } : {})
                });
                if (res.success) {
                  setAdminAccountsList(getAdminAccounts());
                  const refreshed = getVerifiedAdminSession();
                  if (refreshed && refreshed.admin?.id === editingAdminAccount.id) {
                    setAdminSession(refreshed);
                  }
                  setIsNewAdminModalOpen(false);
                  setEditingAdminAccount(null);
                  showToast(`تم تحديث حساب "${newAdminName.trim()}" وصلاحياته بنجاح`);
                } else if (res.isNetworkError) {
                  updateAdminAccount(editingAdminAccount.id, {
                    name: newAdminName.trim(),
                    email: newAdminEmail.trim().toLowerCase(),
                    phone: newAdminPhone.trim() || undefined,
                    role: newAdminRole,
                    permissions: effectivePerms
                  });
                  setAdminAccountsList(getAdminAccounts());
                  setIsNewAdminModalOpen(false);
                  setEditingAdminAccount(null);
                  showToast('تم التحديث في وضع عدم الاتصال بنجاح');
                } else {
                  showToast(res.error || 'تعذر تحديث الحساب الإداري على الخادم');
                  return;
                }
              } else {
                const res = await createAdminAccountOnServer({
                  name: newAdminName.trim(),
                  username: newAdminUsername.trim().toLowerCase(),
                  email: newAdminEmail.trim().toLowerCase(),
                  phone: newAdminPhone.trim() || undefined,
                  role: newAdminRole,
                  permissions: effectivePerms,
                  password: newAdminCustomPassword.trim() || undefined,
                  isActive: true
                });
                if (res.success && res.account) {
                  setAdminAccountsList(getAdminAccounts());
                  setIsNewAdminModalOpen(false);
                  showToast(`تم إنشاء حساب الإداري "${res.account.name}" بنجاح`);
                } else if (res.isNetworkError) {
                  const created = createAdminAccount({
                    name: newAdminName.trim(),
                    username: newAdminUsername.trim().toLowerCase(),
                    email: newAdminEmail.trim().toLowerCase(),
                    phone: newAdminPhone.trim() || undefined,
                    role: newAdminRole,
                    permissions: effectivePerms,
                    isActive: true
                  });
                  setAdminAccountsList(getAdminAccounts());
                  setIsNewAdminModalOpen(false);
                  showToast(`تم إنشاء حساب الإداري "${created.name}" محلياً`);
                } else {
                  showToast(res.error || 'تعذر إنشاء الحساب الإداري على الخادم');
                  return;
                }
              }
              setNewAdminName('');
              setNewAdminUsername('');
              setNewAdminEmail('');
              setNewAdminPhone('');
              setNewAdminCustomPassword('');
              setClearCustomPassword(false);
            } catch (err: any) {
              showToast(err?.message || 'فشل في حفظ الحساب الإداري');
            } finally {
              setIsSavingAdminAccount(false);
            }
          }}
          className="space-y-3.5 text-xs"
        >
          <div>
            <label className="block font-bold text-[#C5CDD2] mb-1">الاسم الكامل للإداري *</label>
            <input
              type="text"
              required
              value={newAdminName}
              onChange={(e) => setNewAdminName(e.target.value)}
              placeholder="مثال: سلمان بن فهد العتيبي"
              className="kh-input"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-bold text-[#C5CDD2] mb-1">اسم المستخدم للدخول *</label>
              <input
                type="text"
                required
                disabled={Boolean(editingAdminAccount)}
                value={newAdminUsername}
                onChange={(e) => setNewAdminUsername(e.target.value)}
                placeholder="مثال: salman_ops"
                className="kh-input font-mono disabled:opacity-60"
              />
            </div>
            <div>
              <label className="block font-bold text-[#C5CDD2] mb-1">البريد الإلكتروني *</label>
              <input
                type="email"
                required
                value={newAdminEmail}
                onChange={(e) => setNewAdminEmail(e.target.value)}
                placeholder="salman@tailor.sa"
                className="kh-input"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-bold text-[#C5CDD2] mb-1">رقم الهاتف (اختياري)</label>
              <input
                type="tel"
                value={newAdminPhone}
                onChange={(e) => setNewAdminPhone(e.target.value)}
                placeholder="05XXXXXXXX"
                className="kh-input font-mono"
              />
            </div>
            <div>
              <label className="block font-bold text-[#C5CDD2] mb-1">الدور الإداري *</label>
              <Select
                value={newAdminRole}
                onChange={(e) => {
                  const r = e.target.value as AdminRole;
                  setNewAdminRole(r);
                  setNewAdminPermissions([...(ROLE_DEFAULT_PERMISSIONS[r] || [])]);
                }}
                className="kh-input font-bold !text-amber-300"
              >
                <option value="STAFF">مشرف دعم ومتابعة (STAFF) - اطلاع ومتابعة</option>
                <option value="ADMIN">مدير عمليات (ADMIN) - تشغيلي وإدارة المشاغل</option>
                <option value="SUPER_ADMIN">المدير العام الأعلى (SUPER ADMIN) - سيادي كامل</option>
              </Select>
            </div>
          </div>

          {/* Optional Custom Account Password */}
          <div className="p-3 bg-[#1E2B33] rounded-xl border border-[#334448] space-y-2">
            <div className="flex items-center justify-between gap-2">
              <label className="font-bold text-[#C5CDD2]">
                كلمة مرور مخصصة للحساب (اختياري — اتركه فارغاً لاستخدام كلمة المرور الموحدة)
              </label>
              {editingAdminAccount?.hasCustomPassword && (
                <StatusBadge tone="amber" size="xs">يمتلك كلمة مخصصة</StatusBadge>
              )}
            </div>
            <input
              type="password"
              dir="ltr"
              minLength={4}
              disabled={clearCustomPassword}
              value={newAdminCustomPassword}
              onChange={(e) => setNewAdminCustomPassword(e.target.value)}
              placeholder={editingAdminAccount ? 'أدخل كلمة جديدة لتغييرها فقط (4+ خانات)...' : 'اختياري: كلمة مرور مستقلة لهذا الحساب...'}
              className="kh-input font-mono text-left disabled:opacity-50"
            />
            {editingAdminAccount?.hasCustomPassword && (
              <label className="flex items-center gap-2 text-[11px] text-amber-300 cursor-pointer pt-0.5">
                <input
                  type="checkbox"
                  checked={clearCustomPassword}
                  onChange={(e) => {
                    setClearCustomPassword(e.target.checked);
                    if (e.target.checked) setNewAdminCustomPassword('');
                  }}
                  className="rounded border-[#3E5358] text-amber-500 focus:ring-amber-500"
                />
                <span>إلغاء الكلمة المخصصة والعودة لكلمة المرور الرئيسية الموحدة</span>
              </label>
            )}
          </div>

          {/* Enterprise Customizable RBAC Role Presets */}
          <div className="p-3 bg-[#1E2B33] rounded-xl border border-[#334448] space-y-2">
            <div className="text-[11px] font-black text-amber-300">
              قوالب الأدوار المؤسسية الجاهزة (قابلة للتخصيص الكامل أدناه):
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5">
              {ADMIN_ROLE_PRESETS.map((preset) => (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => {
                    setNewAdminRole(preset.baseRole);
                    setNewAdminPermissions([...preset.permissions]);
                  }}
                  className="p-2 rounded-lg bg-[#192730] hover:bg-[#22353E] border border-[#334448] hover:border-amber-500/45 text-right transition-colors cursor-pointer"
                >
                  <div className="text-[11px] font-black text-white truncate">{preset.name}</div>
                  <div className="text-[9px] text-[#93A1AA] line-clamp-1 mt-0.5">{preset.description}</div>
                </button>
              ))}
            </div>
          </div>

          {/* Granular Permissions Grouped by Categories */}
          <div className="space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <label className="font-bold text-[#C5CDD2]">الصلاحيات المخصصة لهذا الحساب:</label>
                <StatusBadge tone="amber" size="xs">
                  <span className="font-mono tabular-nums">
                    {newAdminRole === 'SUPER_ADMIN' ? ALL_ADMIN_PERMISSIONS.length : newAdminPermissions.length} / {ALL_ADMIN_PERMISSIONS.length}
                  </span>
                </StatusBadge>
              </div>
              {newAdminRole !== 'SUPER_ADMIN' && (
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setNewAdminPermissions([...(ROLE_DEFAULT_PERMISSIONS[newAdminRole] || [])])}
                    className="px-2 py-1 rounded-lg bg-[#22353E] hover:bg-[#283E48] text-[10px] font-bold text-[#C5CDD2] border border-[#3E5358] cursor-pointer"
                  >
                    افتراضي الرتبة
                  </button>
                  <button
                    type="button"
                    onClick={() => setNewAdminPermissions([...ALL_ADMIN_PERMISSIONS])}
                    className="px-2 py-1 rounded-lg bg-amber-500/15 hover:bg-amber-500/25 text-[10px] font-bold text-amber-300 border border-amber-500/30 cursor-pointer"
                  >
                    تحديد الكل ({ALL_ADMIN_PERMISSIONS.length})
                  </button>
                  <button
                    type="button"
                    onClick={() => setNewAdminPermissions(['VIEW_WORKSHOPS', 'VIEW_USERS', 'VIEW_ORDERS', 'VIEW_LOGS', 'VIEW_MONITORING'])}
                    className="px-2 py-1 rounded-lg bg-[#22353E] hover:bg-[#283E48] text-[10px] font-bold text-emerald-300 border border-[#3E5358] cursor-pointer"
                  >
                    قراءة فقط
                  </button>
                </div>
              )}
            </div>

            {newAdminRole === 'SUPER_ADMIN' ? (
              <div className="p-3 bg-amber-500/10 border border-amber-500/30 rounded-xl text-[11px] text-amber-200 font-bold">
                رتبة المدير العام الأعلى (SUPER ADMIN) تمتلك تلقائياً جميع الصلاحيات الـ {ALL_ADMIN_PERMISSIONS.length} بما فيها الحوكمة العليا وتفويض الحسابات.
              </div>
            ) : (
              <div className="bg-[#1E2B33] p-3 rounded-xl border border-[#334448] max-h-60 overflow-y-auto overscroll-contain space-y-3">
                {PERMISSION_CATEGORIES.map((group) => (
                  <div key={group.category} className="space-y-1.5">
                    <div className="text-[10px] font-black text-amber-400 border-b border-[#334448] pb-1">
                      {group.category}
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                      {group.permissions.map((perm) => {
                        const checked = newAdminPermissions.includes(perm);
                        const meta = PERMISSION_LABELS[perm];
                        return (
                          <label
                            key={perm}
                            className={`flex items-start gap-2 p-2 rounded-lg border cursor-pointer transition-colors ${
                              checked
                                ? 'bg-amber-500/10 border-amber-500/40 text-white'
                                : 'bg-[#192730]/60 border-[#334448] text-[#C5CDD2] hover:border-[#3E5358]'
                            }`}
                          >
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={(e) => {
                                if (e.target.checked) {
                                  setNewAdminPermissions((prev) => Array.from(new Set([...prev, perm])));
                                } else {
                                  setNewAdminPermissions((prev) => prev.filter((p) => p !== perm));
                                }
                              }}
                              className="mt-0.5 rounded border-[#3E5358] text-amber-500 focus:ring-amber-500"
                            />
                            <div className="min-w-0">
                              <div className="text-[11px] font-bold leading-tight">{meta?.title || perm}</div>
                              {meta?.description && (
                                <div className="text-[9px] text-[#93A1AA] leading-snug mt-0.5">{meta.description}</div>
                              )}
                            </div>
                          </label>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </form>
      </ModalShell>

      {/* Custom Subscription Duration Modal */}
      <ModalShell
        isOpen={Boolean(customDaysModalShop)}
        onClose={() => setCustomDaysModalShop(null)}
        title="إدارة مدة الاشتراك - تخصيص دقيق"
        subtitle={customDaysModalShop?.name}
        icon={<Clock className="w-5 h-5 text-amber-400" />}
        headerTone="navy"
        size="md"
        panelClassName="dark"
        bodyClassName="p-3.5 sm:p-6 space-y-4"
        footer={
          <div className="flex flex-wrap items-center justify-end gap-2.5 w-full">
            <Button variant="outline" size="md" onClick={() => setCustomDaysModalShop(null)}>
              إلغاء
            </Button>
            <Button
              type="submit"
              form="kh-custom-days-form"
              variant="luxury"
              size="md"
              leftIcon={<Check className="w-4 h-4 stroke-[3]" />}
            >
              تأكيد التعديل والتمديد
            </Button>
          </div>
        }
      >
        {customDaysModalShop && (
          <div className="space-y-4">
            <SegmentedTabs<'days' | 'date'>
              size="sm"
              fullWidth
              value={customDaysMode}
              onChange={(modeVal) => {
                setCustomDaysMode(modeVal);
                setCustomDaysError('');
                if (modeVal === 'date' && !customDateInput) {
                  setCustomDateInput(customDaysModalShop.subscriptionEndDate);
                }
              }}
              items={[
                { id: 'days', label: 'إضافة عدد أيام (+Days)' },
                { id: 'date', label: 'تحديد تاريخ انتهاء محدد' },
              ]}
            />

            <form
              id="kh-custom-days-form"
              onSubmit={(e) => {
                e.preventDefault();
                setCustomDaysError('');

                if (customDaysMode === 'days') {
                  const trimmed = customDaysInput.trim();
                  if (!trimmed) {
                    setCustomDaysError('يرجى إدخال عدد الأيام المطلوب إضافتها.');
                    return;
                  }
                  const daysNum = Number(trimmed);
                  if (isNaN(daysNum)) {
                    setCustomDaysError('يرجى إدخال أرقام فقط.');
                    return;
                  }
                  if (!Number.isInteger(daysNum)) {
                    setCustomDaysError('يرجى إدخال رقم صحيح بدون كسور.');
                    return;
                  }
                  if (daysNum <= 0) {
                    setCustomDaysError('يجب أن يكون عدد الأيام أكبر من الصفر.');
                    return;
                  }
                  if (daysNum > 3650) {
                    setCustomDaysError('الحد الأقصى للتمديد لمرة واحدة هو 3650 يوم (10 سنوات).');
                    return;
                  }

                  handleExtend(customDaysModalShop.id, daysNum, subscriptionActionReason);
                  setCustomDaysModalShop(null);
                  setCustomDaysInput('30');
                  setSubscriptionActionReason('');
                } else {
                  if (!customDateInput) {
                    setCustomDaysError('يرجى اختيار تاريخ الانتهاء الجديد.');
                    return;
                  }
                  const targetDate = new Date(customDateInput);
                  if (isNaN(targetDate.getTime())) {
                    setCustomDaysError('صيغة التاريخ غير صالحة.');
                    return;
                  }
                  const today = new Date();
                  today.setHours(0, 0, 0, 0);
                  targetDate.setHours(0, 0, 0, 0);

                  const curEnd = new Date(customDaysModalShop.subscriptionEndDate);
                  curEnd.setHours(0, 0, 0, 0);

                  const diffDays = Math.round((targetDate.getTime() - curEnd.getTime()) / (1000 * 60 * 60 * 24));
                  if (diffDays === 0) {
                    setCustomDaysError('التاريخ المختار يطابق تماماً تاريخ الانتهاء الحالي.');
                    return;
                  }

                  handleSetCustomEndDate(customDaysModalShop.id, customDateInput, subscriptionActionReason);
                }
              }}
              className="space-y-4 text-xs"
            >
              <div className="p-3.5 bg-[#1E2B33] rounded-2xl border border-[#334448] space-y-1.5 text-[#C5CDD2]">
                <div className="flex items-center justify-between">
                  <span className="text-[#93A1AA]">تاريخ الانتهاء الحالي:</span>
                  <span className="font-mono tabular-nums font-bold text-white">{customDaysModalShop.subscriptionEndDate}</span>
                </div>

                {customDaysMode === 'days' ? (
                  (() => {
                    const daysNum = Number(customDaysInput.trim());
                    if (!isNaN(daysNum) && Number.isInteger(daysNum) && daysNum > 0) {
                      const currentEnd = new Date(customDaysModalShop.subscriptionEndDate);
                      const now = new Date();
                      const base = currentEnd > now ? currentEnd : now;
                      base.setDate(base.getDate() + daysNum);
                      const expectedEnd = base.toISOString().slice(0, 10);
                      return (
                        <div className="flex items-center justify-between text-amber-400 font-bold pt-1.5 border-t border-[#334448]">
                          <span>تاريخ الانتهاء الجديد المتوقع:</span>
                          <span className="font-mono tabular-nums">{expectedEnd}</span>
                        </div>
                      );
                    }
                    return null;
                  })()
                ) : (
                  customDateInput && (
                    <div className="flex items-center justify-between text-amber-400 font-bold pt-1.5 border-t border-[#334448]">
                      <span>تاريخ الانتهاء الجديد:</span>
                      <span className="font-mono tabular-nums">{customDateInput}</span>
                    </div>
                  )
                )}
              </div>

              {customDaysMode === 'days' ? (
                <div>
                  <label className="block font-bold text-[#C5CDD2] mb-1.5">
                    عدد الأيام الإضافية المراد زيادتها: *
                  </label>
                  <div className="relative">
                    <input
                      type="number"
                      min="1"
                      step="1"
                      required
                      value={customDaysInput}
                      onChange={(e) => {
                        setCustomDaysInput(e.target.value);
                        setCustomDaysError('');
                      }}
                      placeholder="مثال: 45"
                      className="kh-input font-mono font-bold text-sm"
                      autoFocus
                    />
                    <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#93A1AA] text-xs pointer-events-none">يوم</span>
                  </div>
                </div>
              ) : (
                <div>
                  <label className="block font-bold text-[#C5CDD2] mb-1.5">
                    تاريخ انتهاء الصلاحية المحدد الجديد: *
                  </label>
                  <input
                    type="date"
                    required
                    value={customDateInput}
                    onChange={(e) => {
                      setCustomDateInput(e.target.value);
                      setCustomDaysError('');
                    }}
                    className="kh-input font-mono font-bold text-sm"
                  />
                </div>
              )}

              <div>
                <label className="block font-bold text-[#C5CDD2] mb-1.5">
                  سبب تعديل الاشتراك (يُوثّق في سجل الاشتراك والتدقيق):
                </label>
                <input
                  type="text"
                  value={subscriptionActionReason}
                  onChange={(e) => setSubscriptionActionReason(e.target.value)}
                  placeholder="مثال: تجديد سنوي بعد تأكيد التحويل البنكي / تعويض فترة صيانة..."
                  className="kh-input"
                />
              </div>

              {customDaysError && (
                <p className="text-rose-400 text-[11px] font-semibold mt-1.5 flex items-center gap-1">
                  <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                  <span>{customDaysError}</span>
                </p>
              )}
            </form>
          </div>
        )}
      </ModalShell>

      {/* Change Subscription Plan Modal */}
      <ModalShell
        isOpen={Boolean(planModalShop)}
        onClose={() => setPlanModalShop(null)}
        title="تعديل باقة المشغل"
        subtitle={planModalShop?.name}
        icon={<CreditCard className="w-5 h-5 text-amber-400" />}
        headerTone="navy"
        size="md"
        panelClassName="dark"
        bodyClassName="p-3.5 sm:p-6 space-y-4"
        footer={
          <div className="flex flex-wrap items-center justify-end gap-2.5 w-full">
            <Button variant="outline" size="md" onClick={() => setPlanModalShop(null)}>
              إلغاء
            </Button>
            <Button
              type="submit"
              form="kh-plan-modal-form"
              variant="luxury"
              size="md"
              leftIcon={<Check className="w-4 h-4 stroke-[3]" />}
            >
              تحديث الباقة
            </Button>
          </div>
        }
      >
        {planModalShop && (
          <form
            id="kh-plan-modal-form"
            onSubmit={(e) => {
              e.preventDefault();
              handleUpdatePlan(planModalShop.id, selectedNewPlanId, subscriptionActionReason);
            }}
            className="space-y-4 text-xs"
          >
            <div>
              <label className="block font-bold text-[#C5CDD2] mb-2">اختر باقة الاشتراك المناسبة للمشغل:</label>
              <div className="space-y-2 max-h-[48vh] overflow-y-auto overscroll-contain pr-1">
                {ADMIN_PLAN_CATALOG.map(plan => (
                  <OptionTile
                    key={plan.id}
                    selected={selectedNewPlanId === plan.id}
                    tone="amber"
                    onClick={() => setSelectedNewPlanId(plan.id)}
                    className="w-full p-3.5 flex items-start gap-3"
                  >
                    <div className="flex-1">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="font-bold text-white text-xs">{plan.name}</span>
                        <div className="flex items-center gap-1.5">
                          <StatusBadge tone={plan.monthlyEquivalentPrice === 0 ? 'sky' : 'emerald'} size="xs">
                            <span className="tabular-nums">{plan.billingLabel}</span>
                          </StatusBadge>
                          <StatusBadge tone={selectedNewPlanId === plan.id ? 'amber' : 'neutral'} size="xs">
                            <span className="tabular-nums">{plan.durationDays} يوم</span>
                          </StatusBadge>
                        </div>
                      </div>
                      <p className="text-[11px] text-[#93A1AA] mt-0.5">{plan.description}</p>
                      <div className="text-[10px] text-amber-300/90 mt-1 tabular-nums">
                        الحدود: {plan.maxStaffDefault} موظفين · {plan.maxOrdersDefault === 'unlimited' ? 'طلبات غير محدودة' : `${plan.maxOrdersDefault} طلب/شهر`}
                      </div>
                    </div>
                  </OptionTile>
                ))}
              </div>
            </div>
            <div>
              <label className="block font-bold text-[#C5CDD2] mb-1">سبب تغيير الباقة (يُوثّق في السجل):</label>
              <input
                type="text"
                value={subscriptionActionReason}
                onChange={(e) => setSubscriptionActionReason(e.target.value)}
                placeholder="مثال: ترقية بناءً على طلب مالك الورشة..."
                className="kh-input"
              />
            </div>
          </form>
        )}
      </ModalShell>

      <AdminCommandPalette
        isOpen={isCommandPaletteOpen}
        onClose={() => setIsCommandPaletteOpen(false)}
        shops={shops}
        registeredAccounts={registeredAccounts}
        adminAccounts={adminAccountsList}
        financeLedger={financeLedger}
        supportTickets={supportTickets}
        auditLogs={adminActionLogs}
        hasPermission={hasAdminPermission}
        onSelectTab={navigateToTab}
        onInspectShop={(s) => setSelectedShopForDetail(s)}
        onSelectUserSearch={(q) => setUserSearchQuery(q)}
        onSelectSubscriptionSearch={(q) => setSubSearchQuery(q)}
        onSelectSupportTicket={(ticketId) => {
          setSelectedShopForDetail(null);
          setSelectedSupportTicketId(ticketId);
          setActiveTab('support');
        }}
        onSelectLogSearch={(q) => setLogSearchQuery(q)}
        onOpenNewShop={() => {
          setShopToEdit(null);
          setIsAddModalOpen(true);
        }}
        onOpenCreateUser={() => {
          if (shops.length > 0 && !newUserShopId) setNewUserShopId(shops[0].id);
          setIsCreateUserModalOpen(true);
        }}
        onExportBackup={handleExportPlatformBackup}
        onLockSession={handleManualLockSession}
      />

      {/* Create New User Modal */}
      <ModalShell
        isOpen={isCreateUserModalOpen}
        onClose={() => setIsCreateUserModalOpen(false)}
        title="إنشاء حساب مستخدم جديد"
        subtitle="إضافة خياط، موظف استقبال، أو مدير لمشغل مسجل"
        icon={<UserPlus className="w-5 h-5 text-amber-400" />}
        headerTone="navy"
        size="lg"
        mobileFullScreen
        panelClassName="dark"
        bodyClassName="p-3.5 sm:p-6 space-y-4"
        footer={
          <div className="flex flex-wrap items-center justify-end gap-2.5 w-full">
            <Button variant="outline" size="md" onClick={() => setIsCreateUserModalOpen(false)}>
              إلغاء
            </Button>
            <Button
              type="submit"
              form="kh-create-user-form"
              variant="luxury"
              size="md"
              loading={isCreatingUser}
              disabled={isCreatingUser}
              leftIcon={<UserPlus className="w-4 h-4 stroke-[2.5]" />}
            >
              إنشاء وتفعيل الحساب
            </Button>
          </div>
        }
      >
        <form id="kh-create-user-form" onSubmit={handleCreateUserAccount} className="space-y-4 text-xs">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-bold text-[#C5CDD2] mb-1">المشغل التابع له *</label>
              <Select
                value={newUserShopId}
                onChange={(e) => setNewUserShopId(e.target.value)}
                required
                className="kh-input font-bold !text-amber-300"
              >
                <option value="" disabled>اختر المشغل...</option>
                {shops.map(shop => (
                  <option key={shop.id} value={shop.id}>
                    {shop.name} ({shop.city})
                  </option>
                ))}
              </Select>
            </div>

            <div>
              <label className="block font-bold text-[#C5CDD2] mb-1">الدور الوظيفي *</label>
              <Select
                value={newUserRole}
                onChange={(e) => setNewUserRole(e.target.value as any)}
                className="kh-input font-bold"
              >
                <option value="owner">مدير المشغل (Owner / Manager)</option>
                <option value="tailor">خياط رئيسي / مقصّ دار (Tailor)</option>
                <option value="receptionist">موظف استقبال وطلبات (Receptionist)</option>
              </Select>
            </div>
          </div>

          <div>
            <label className="block font-bold text-[#C5CDD2] mb-1">الاسم الكامل للمستخدم *</label>
            <input
              type="text"
              required
              value={newUserName}
              onChange={(e) => setNewUserName(e.target.value)}
              placeholder="مثال: عبد الله محمد الشمري"
              className="kh-input font-semibold"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-bold text-[#C5CDD2] mb-1">اسم المستخدم للدخول (Username) *</label>
              <input
                type="text"
                required
                value={newUserUsername}
                onChange={(e) => setNewUserUsername(e.target.value.toLowerCase().replace(/\s+/g, ''))}
                placeholder="مثال: abdullah2026"
                className="kh-input font-mono"
              />
            </div>

            <div>
              <label className="block font-bold text-[#C5CDD2] mb-1">رقم الجوال</label>
              <input
                type="tel"
                value={newUserPhone}
                onChange={(e) => setNewUserPhone(e.target.value)}
                placeholder="05xxxxxxxx"
                className="kh-input font-mono"
              />
            </div>
          </div>

          <div>
            <label className="block font-bold text-[#C5CDD2] mb-1">البريد الإلكتروني (اختياري)</label>
            <input
              type="email"
              dir="ltr"
              value={newUserEmail}
              onChange={(e) => setNewUserEmail(e.target.value.toLowerCase().trim())}
              placeholder="owner@gmail.com"
              className="kh-input font-mono"
            />
          </div>

          <div>
            <label className="block font-bold text-[#C5CDD2] mb-1">كلمة المرور الابتدائية *</label>
            <input
              type="password"
              required
              minLength={4}
              value={newUserPassword}
              onChange={(e) => setNewUserPassword(e.target.value)}
              placeholder="أدخل كلمة مرور سهلة (4 خانات فأكثر)"
              className="kh-input font-mono"
            />
            <span className="text-[10px] text-[#93A1AA] mt-1 block">تُحفظ كلمة المرور مشفرة ومحمية على الخادم ولا تُعرض نصياً.</span>
          </div>
        </form>
      </ModalShell>

      {/* Edit User Password Modal */}
      <ModalShell
        isOpen={Boolean(editingAccountPassword)}
        onClose={() => setEditingAccountPassword(null)}
        title="تغيير كلمة مرور المستخدم"
        subtitle={editingAccountPassword ? `${editingAccountPassword.name} (@${editingAccountPassword.username})` : undefined}
        icon={<KeyRound className="w-5 h-5 text-amber-400" />}
        headerTone="navy"
        size="md"
        panelClassName="dark"
        bodyClassName="p-3.5 sm:p-6 space-y-4"
        footer={
          <div className="flex flex-wrap items-center justify-end gap-2.5 w-full">
            <Button
              variant="outline"
              size="md"
              disabled={isUpdatingUserPassword}
              onClick={() => setEditingAccountPassword(null)}
            >
              إلغاء
            </Button>
            <Button
              type="submit"
              form="kh-edit-user-pass-form"
              variant="luxury"
              size="md"
              loading={isUpdatingUserPassword}
              disabled={isUpdatingUserPassword}
              leftIcon={<Check className="w-4 h-4 stroke-[3]" />}
            >
              حفظ كلمة المرور
            </Button>
          </div>
        }
      >
        {editingAccountPassword && (
          <form
            id="kh-edit-user-pass-form"
            onSubmit={async (e) => {
              e.preventDefault();
              if (isUpdatingUserPassword) return;
              if (!newUserPassword.trim() || newUserPassword.trim().length < 4) {
                showToast('يرجى إدخال كلمة مرور جديدة (4 خانات على الأقل)');
                return;
              }
              setIsUpdatingUserPassword(true);
              try {
                const res = await updateRegisteredAccountPasswordConfirmed(editingAccountPassword.id, newUserPassword.trim());
                if (!res.success || !res.accounts) {
                  showToast(res.error || 'تعذر تحديث كلمة مرور المستخدم على الخادم');
                  return;
                }
                setRegisteredAccounts(res.accounts);
                logAdminAction('تحديث كلمة مرور مستخدم', editingAccountPassword.name, `@${editingAccountPassword.username}`);
                setAdminActionLogs(getAdminActionLogs());
                scheduleCloudVaultPush();
                setEditingAccountPassword(null);
                setNewUserPassword('');
                showToast('تم تحديث كلمة مرور المستخدم ومزامنتها بنجاح');
              } catch (err: any) {
                showToast(err?.message || 'تعذر تحديث كلمة مرور المستخدم');
              } finally {
                setIsUpdatingUserPassword(false);
              }
            }}
            className="space-y-4 text-xs"
          >
            <div>
              <label className="block font-bold text-[#C5CDD2] mb-1.5">كلمة المرور الجديدة *</label>
              <input
                type="text"
                required
                value={newUserPassword}
                onChange={(e) => setNewUserPassword(e.target.value)}
                placeholder="أدخل كلمة المرور الجديدة..."
                className="kh-input font-mono text-sm"
                autoFocus
              />
            </div>
          </form>
        )}
      </ModalShell>

      {/* Sensitive Action Confirmation Modal */}
      {isSensitiveModalOpen && (
        <Suspense fallback={null}>
          <LazySensitiveActionConfirmModal
            isOpen={isSensitiveModalOpen}
            request={sensitiveActionRequest}
            onClose={() => {
              setIsSensitiveModalOpen(false);
              setSensitiveActionRequest(null);
              setPendingSensitiveCallback(null);
            }}
            onConfirm={async () => {
              if (pendingSensitiveCallback) {
                await pendingSensitiveCallback();
              }
            }}
          />
        </Suspense>
      )}

      {/* ========================================================================= */}
      {/* شاشة قفل الجلسة عند الخمول أو القفل اليدوي (Admin Inactivity Lock Overlay)*/}
      {/* ========================================================================= */}
      {isSessionAutoLocked && (
        <div className="fixed inset-0 z-50 bg-[#141E26]/[0.96] flex items-center justify-center p-4 select-text animate-in fade-in duration-150">
          <div className="relative w-full max-w-md bg-[#1D2B33] border border-amber-500/40 rounded-3xl p-6 sm:p-8 shadow-2xl text-center text-white animate-in zoom-in-95 duration-200">
            {/* الشعار والقفل */}
            <div className="w-16 h-16 mx-auto rounded-2xl bg-amber-500/15 border border-amber-500/30 text-amber-400 flex items-center justify-center mb-3.5">
              <Lock className="w-8 h-8 stroke-[2.2]" />
            </div>

            <h2 className="text-xl sm:text-2xl font-black text-white tracking-tight">
              الجلسة الإدارية مقفلة للأمان
            </h2>
            <p className="text-xs text-[#93A1AA] font-medium mt-1.5 leading-relaxed">
              {pinRequired && lockScreenMode === 'pin'
                ? 'تم قفل الجلسة لحماية بيانات المشاغل. أدخل رمز PIN الأمان أو بدّل إلى كلمة المرور لاستئناف العمل.'
                : 'تم قفل الجلسة لحماية بيانات المشاغل وسجلات النظام. أدخل كلمة المرور الإدارية لاستئناف العمل.'}
            </p>

            {/* بطاقة الحساب الإداري الحالي */}
            <div className="my-3.5 p-3 rounded-2xl bg-[#1E2B33] border border-[#334448] flex items-center justify-between text-xs text-right">
              <div className="flex items-center gap-2.5">
                <RoleInsignia role={adminSession?.role || 'SUPER_ADMIN'} size="sm" />
                <div>
                  <div className="font-bold text-white">{adminSession?.admin?.name || 'المدير العام'}</div>
                  <div className="text-[10px] text-amber-400 font-bold">{ROLE_LABELS[adminSession?.role || 'SUPER_ADMIN'].title}</div>
                </div>
              </div>
              <StatusBadge tone="emerald" size="xs">
                الجلسة محفوظة
              </StatusBadge>
            </div>

            {passkeysList.length > 0 && adminSession?.role === 'SUPER_ADMIN' && (
              <div className="mb-3">
                <Button
                  type="button"
                  variant="luxury"
                  size="lg"
                  fullWidth
                  loading={isUnlockingWithBiometric}
                  leftIcon={<Fingerprint className="w-5 h-5" />}
                  onClick={() => void handleUnlockWithBiometric()}
                >
                  فتح القفل الآن بالبصمة
                </Button>
              </div>
            )}

            {pinRequired && (
              <div className="mb-3">
                <SegmentedTabs<'password' | 'pin'>
                  size="sm"
                  fullWidth
                  value={lockScreenMode}
                  onChange={(m) => {
                    setLockScreenMode(m);
                    setLockScreenError('');
                  }}
                  items={[
                    { id: 'password', label: 'كلمة المرور' },
                    { id: 'pin', label: 'رمز PIN السريع' }
                  ]}
                />
              </div>
            )}

            {lockScreenError && (
              <div className="mb-3 p-2.5 bg-rose-500/15 border border-rose-500/30 text-rose-300 text-xs font-bold rounded-xl flex items-center justify-center gap-2">
                <AlertTriangle className="w-4 h-4 shrink-0 text-rose-400" />
                <span>{lockScreenError}</span>
              </div>
            )}

            <form onSubmit={handleUnlockLockScreen} className="space-y-3">
              {pinRequired && lockScreenMode === 'pin' ? (
                <>
                  <div className="flex items-center justify-between px-1">
                    <label className="text-xs font-bold text-[#C5CDD2]">أدخل رمز PIN الأمان (4-8 أرقام)</label>
                    <button
                      type="button"
                      onClick={() => setLockScreenShowPin(!lockScreenShowPin)}
                      className="text-[11px] text-amber-400 hover:text-amber-300 font-bold flex items-center gap-1 cursor-pointer"
                    >
                      {lockScreenShowPin ? <EyeOff className="w-3 h-3" /> : <Eye className="w-3 h-3" />}
                      <span>{lockScreenShowPin ? 'إخفاء' : 'إظهار الرمز'}</span>
                    </button>
                  </div>

                  {/* مربعات خانات الـ PIN الستة */}
                  <div className="flex items-center justify-center gap-1.5 py-1" dir="ltr">
                    {[0, 1, 2, 3, 4, 5].map((index) => {
                      const digit = lockScreenPinInput[index];
                      const isFilled = digit !== undefined;
                      const isCurrent = lockScreenPinInput.length === index;
                      return (
                        <div
                          key={index}
                          className={`w-9 h-11 sm:w-10 sm:h-12 rounded-xl border flex items-center justify-center font-mono text-base font-black transition-all ${
                            isFilled
                              ? 'border-amber-500 bg-amber-500/20 text-white'
                              : isCurrent
                              ? 'border-amber-400 bg-[#22353E] ring-1 ring-amber-500/35'
                              : 'border-[#334448] bg-[#1E2B33] text-[#93A1AA]'
                          }`}
                        >
                          {isFilled ? (lockScreenShowPin ? digit : '●') : ''}
                        </div>
                      );
                    })}
                  </div>

                  <div className="relative max-w-xs mx-auto">
                    <input
                      type={lockScreenShowPin ? 'text' : 'password'}
                      inputMode="numeric"
                      pattern="[0-9]*"
                      maxLength={8}
                      value={lockScreenPinInput}
                      onChange={(e) => {
                        const val = normalizeNumericDigits(e.target.value).replace(/\D/g, '').slice(0, 8);
                        setLockScreenPinInput(val);
                        if (lockScreenError) setLockScreenError('');
                      }}
                      placeholder="أدخل رمز PIN لإلغاء القفل..."
                      className="kh-input text-center font-mono tracking-widest text-xs"
                      autoFocus
                    />
                  </div>

                  {/* لوحة أزرار رقمية افتراضية تفاعلية */}
                  <div className="grid grid-cols-3 gap-1.5 pt-1 max-w-[240px] mx-auto text-xs font-mono font-bold" dir="ltr">
                    {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((digit) => (
                      <button
                        key={digit}
                        type="button"
                        onClick={() => {
                          if (lockScreenPinInput.length < 8) {
                            setLockScreenPinInput((prev) => prev + digit);
                            if (lockScreenError) setLockScreenError('');
                          }
                        }}
                        className="py-2 min-h-[44px] bg-[#22353E] hover:bg-[#283E48] active:bg-amber-600 border border-[#3E5358] rounded-xl text-white transition-colors cursor-pointer"
                      >
                        {digit}
                      </button>
                    ))}
                    <button
                      type="button"
                      onClick={() => setLockScreenPinInput('')}
                      className="py-2 min-h-[44px] bg-[#1E2B33] hover:bg-[#22353E] text-[#93A1AA] border border-[#334448] rounded-xl text-[10px] font-sans font-bold transition-colors cursor-pointer"
                    >
                      مسح
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        if (lockScreenPinInput.length < 8) {
                          setLockScreenPinInput((prev) => prev + '0');
                          if (lockScreenError) setLockScreenError('');
                        }
                      }}
                      className="py-2 min-h-[44px] bg-[#22353E] hover:bg-[#283E48] active:bg-amber-600 border border-[#3E5358] rounded-xl text-white transition-colors cursor-pointer"
                    >
                      0
                    </button>
                    <button
                      type="button"
                      onClick={() => setLockScreenPinInput((prev) => prev.slice(0, -1))}
                      className="py-2 min-h-[44px] bg-[#1E2B33] hover:bg-[#22353E] text-[#93A1AA] border border-[#334448] rounded-xl text-[11px] font-sans font-bold transition-colors cursor-pointer"
                    >
                      ⌫
                    </button>
                  </div>

                  <Button
                    type="submit"
                    variant="luxury"
                    size="lg"
                    fullWidth
                    disabled={lockScreenPinInput.length < 4}
                    leftIcon={<Unlock className="w-4 h-4 stroke-[2.5]" />}
                    className="mt-2"
                  >
                    إلغاء القفل واستئناف العمل
                  </Button>
                </>
              ) : (
                <>
                  <div className="text-right space-y-1.5">
                    <div className="flex items-center justify-between px-1">
                      <label className="text-xs font-bold text-[#C5CDD2]">كلمة المرور الإدارية الموحدة</label>
                      <button
                        type="button"
                        onClick={() => setLockScreenShowPassword((v) => !v)}
                        className="text-[11px] text-amber-400 hover:text-amber-300 font-bold flex items-center gap-1 cursor-pointer"
                      >
                        {lockScreenShowPassword ? <EyeOff className="w-3 h-3" /> : <Eye className="w-3 h-3" />}
                        <span>{lockScreenShowPassword ? 'إخفاء' : 'إظهار'}</span>
                      </button>
                    </div>
                    <input
                      type={lockScreenShowPassword ? 'text' : 'password'}
                      dir="ltr"
                      value={lockScreenPasswordInput}
                      onChange={(e) => {
                        setLockScreenPasswordInput(e.target.value);
                        if (lockScreenError) setLockScreenError('');
                      }}
                      placeholder="أدخل كلمة المرور لاستئناف الجلسة..."
                      className="kh-input font-mono text-left text-sm"
                      autoFocus
                    />
                  </div>

                  <Button
                    type="submit"
                    variant="luxury"
                    size="lg"
                    fullWidth
                    disabled={!lockScreenPasswordInput.trim()}
                    leftIcon={<Unlock className="w-4 h-4 stroke-[2.5]" />}
                    className="mt-2"
                  >
                    إلغاء القفل واستئناف العمل
                  </Button>
                </>
              )}
            </form>

            {/* خيار الخروج */}
            <div className="mt-3.5 pt-3 border-t border-[#334448] flex items-center justify-end text-xs text-[#93A1AA]">
              <button
                type="button"
                onClick={handleAdminLogout}
                className="hover:text-rose-400 transition-colors text-[11px] font-bold flex items-center gap-1 cursor-pointer"
              >
                <LogOut className="w-3 h-3" />
                <span>تسجيل الخروج والعودة</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
