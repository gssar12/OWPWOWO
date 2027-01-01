import { User, UserRole, WorkshopStaffPermission, TailorShop, SubscriptionPlan, SubscriptionPlanId, SimulationSession, AdminRole, AdminPermission, AdminAccount, AdminSession } from '../types';
import {
  getAdminAccounts,
  createAdminAccount,
  updateAdminAccount,
  deleteAdminAccount,
  assertAdminPermission,
  assertRoleLevel,
  setVerifiedAdminSessionFromServer,
  setOfflineVerifiedAdminSession,
  getVerifiedAdminSession,
  isOfflineAdminSessionActive,
  clearAdminSession,
  syncAdminAccountsFromServer,
  ROLE_DEFAULT_PERMISSIONS,
  SUPER_ADMIN_PRIMARY_EMAIL
} from './rbacSecurity';
import {
  generateSalt,
  generateSecureId,
  hashPasswordWithSalt,
  purgeLegacyClientSecrets
} from './cryptoSecurity';
import {
  getAdminBearerToken,
  setAdminBearerToken,
  getAdminGateToken,
  setAdminGateToken,
  setWorkshopBearerToken,
  getWorkshopBearerToken,
  getPreferredAuthHeader,
  clearAdminTokens,
  clearWorkshopToken
} from './sessionTokens';
import {
  cacheWorkshopOfflineVerifier,
  cacheWorkshopOfflinePinVerifier,
  verifyWorkshopOfflineCredentials,
  verifyWorkshopOfflinePinByUserId,
  setWorkshopOfflineAccountActive,
  removeWorkshopOfflineAccount,
  syncWorkshopOfflineSnapshot,
  cacheWorkshopShopSnapshot,
  getCachedWorkshopShopSnapshot,
  saveOfflineDemoState,
  readOfflineDemoState,
  cacheAdminGateOfflineVerifier,
  cacheAdminPortalPasscodeOfflineVerifier,
  clearAdminPortalPasscodeOfflineVerifier,
  verifyAdminGateOffline,
  cacheAdminPinOfflineVerifier,
  verifyAdminPinOffline,
  cacheAdminRolePasswordOfflineVerifier,
  cacheAdminAccountPasswordOfflineVerifier,
  clearAdminAccountPasswordOfflineVerifier,
  removeAdminAccountFromOfflineVault,
  cacheAdminUsernameMap,
  verifyAdminUnifiedOffline,
  setOfflineAdminPinRequired,
  isOfflineAdminPinRequired,
  hasOfflineAdminPinConfigured,
  hasAnyOfflineAdminConfigured,
  getOfflineAdminPasskeys,
  hasOfflineAdminBiometricConfigured,
  saveOfflineAdminPasskey,
  touchOfflineAdminPasskeyUsage,
  removeOfflineAdminPasskey,
  syncOfflineAdminPasskeysFromServer,
  hasOfflineAdminRecoveryCodes,
  cacheOfflineAdminRecoveryCodes,
  verifyAndConsumeOfflineRecoveryCode,
  type OfflinePasskeyCredential,
  setOfflineAdminGateUnlocked,
  isOfflineAdminGateUnlocked,
  clearOfflineAdminVault,
  purgeAllOfflineAuthVerifiers,
  normalizeNumericDigits,
  normalizeAuthIdentifier,
  isDeviceOffline,
  fetchWithTimeout,
  coalescedCachedGet,
  invalidateCachedGet,
  isOfflineOrGatewayFailure
} from './offlineAuth';
import {
  generateRecoveryCodes,
  mapWebAuthnErrorToArabic,
  registerAdminBiometricCredential,
  requestAdminBiometricAssertion,
  verifyBiometricAssertionLocally,
  type BiometricRegistrationResult
} from './biometricAuth';
import {
  STRESS_WORKSHOP_ID,
  STRESS_WORKSHOP_USERNAME,
  STRESS_TEST_SHOP,
} from './stressWorkshopMeta';
import { dispatchLocalWorkshopMutation, runWithoutCloudMutationEvent } from './syncEvents';
import { auth, isAdminGoogleUser, signInWithGooglePopup } from '../lib/firebase';
import {
  probeCloudAdminBootstrap,
  pullAdminAuthFromCloud,
  pushAdminAuthToCloud
} from '../services/adminCloudAuthService';

export const SUBSCRIPTION_PLANS: SubscriptionPlan[] = [
  {
    id: 'trial',
    name: 'فترة تجريبية',
    priceMonthly: 0,
    priceYearly: 0,
    maxOrdersPerMonth: 50,
    maxStaff: 3,
    features: [
      'فترة تجربة مجانية شاملة (14 يوماً)',
      'إدارة العملاء ودفتر المقاسات الكامل',
      'طباعة كروت التفصيل وسندات الاستلام',
      'إشعارات وتنبيهات واتساب للعملاء'
    ]
  },
  {
    id: 'monthly',
    name: 'اشتراك شهري',
    priceMonthly: 149,
    priceYearly: 1490,
    maxOrdersPerMonth: 'unlimited',
    maxStaff: 10,
    isPopular: false,
    features: [
      'اشتراك شهري شامل لكافة خدمات المنصة (30 يوماً)',
      'عدد غير محدود من الطلبات والعملاء',
      'المخصص البصري لتفاصيل الثوب الرجالي',
      'إدارة المدفوعات والقبض والعربون والمتبقي',
      'إدارة مخزون الأقمشة وحركات القص وإتلاف القماش',
      'نسخ احتياطي سحابي تلقائي وتقارير مالية دورية',
      'دعم فني مخصص ومستمر طوال فترة الاشتراك'
    ]
  },
  {
    id: 'yearly',
    name: 'اشتراك سنوي',
    priceMonthly: 124,
    priceYearly: 1490,
    maxOrdersPerMonth: 'unlimited',
    maxStaff: 25,
    isPopular: true,
    badge: 'وفر شهرين (الأكثر توفيراً)',
    features: [
      'اشتراك سنوي كامل (365 يوماً) مع توفير شهرين كاملين',
      'عدد غير محدود من الطلبات والعملاء والمقاسات',
      'المخصص البصري ثنائي الأبعاد للأثواب الرجالية',
      'إدارة المدفوعات والقبض والعربون والمتبقي',
      'الفاتورة الإلكترونية المعتمدة ونظام الباركود ZATCA',
      'إدارة مخزون الأقمشة وحركات القص وزر إتلاف القماش المقصوص',
      'مزامنة سحابية هادئة تلقائية بدون انقطاع',
      'أولوية الدعم الفني وتحديثات المشغل المستمرة طوال العام'
    ]
  }
];

// Display-only placeholder profile when rendering non-authenticated template views
export const DEFAULT_USER: User = {
  id: 'guest-preview',
  name: 'مستخدم المشغل',
  email: '',
  role: 'owner',
  phone: '',
  avatar: '',
  shopId: 'shop-main',
  shopName: 'مشغل الخياطة'
};

export const DEFAULT_SHOP: TailorShop = {
  id: 'shop-main',
  name: 'مشغل غُرزة للخياطة',
  tagline: 'فن التفصيل الرفيع والأناقة الأصيلة',
  city: 'الرياض',
  address: 'الشارع العام',
  phone: '',
  whatsapp: '',
  workshopType: 'thobe',
  businessType: 'thobe',
  planId: 'monthly',
  subscriptionStartDate: new Date().toISOString().slice(0, 10),
  subscriptionEndDate: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10),
  isTrial: false,
  autoRenew: true,
  isActive: true
};

export interface RegisteredAccount {
  id: string;
  name: string;
  email: string;
  username: string;
  phone: string;
  password?: string;
  passwordSalt?: string;
  passwordHash?: string;
  role: UserRole;
  jobTitle?: string;
  permissions?: WorkshopStaffPermission[];
  hasPin?: boolean;
  shopId: string;
  shopName: string;
  avatar?: string;
  createdAt: string;
  isActive?: boolean;
  lastLoginAt?: string;
}

const STORAGE_KEYS = {
  CURRENT_USER: 'tailor_app_current_user',
  SHOP_PROFILE: 'tailor_app_shop_profile',
  LOGGED_OUT: 'tailor_app_logged_out',
  REGISTERED_ACCOUNTS: 'tailor_app_registered_accounts',
  SECURITY_ATTEMPTS: 'tailor_app_security_attempts',
  SECURITY_LOGS: 'tailor_app_security_logs',
  SIMULATION_SESSION: 'tailor_app_simulation_session'
};

// Purge any legacy client-stored secrets immediately on module load
purgeLegacyClientSecrets();

// ============================================================================
// SERVER AUTHENTICATION & ADMIN SECURITY WRAPPERS
// ============================================================================

let runtimePinRequiredFlag: boolean | null = null;

export function isAdminPinRequired(): boolean {
  if (runtimePinRequiredFlag !== null) return runtimePinRequiredFlag;
  return isOfflineAdminPinRequired();
}

const buildOfflineBootstrapFallback = () => {
  const offlinePinReq = isOfflineAdminPinRequired();
  const offlinePinConfigured = hasOfflineAdminPinConfigured();
  const hasAnyAdmin = hasAnyOfflineAdminConfigured();
  const biometricConfigured = hasOfflineAdminBiometricConfigured();
  const hasRecoveryCodes = hasOfflineAdminRecoveryCodes();
  return {
    backendAvailable: false,
    // Fail-closed: NEVER allow first-time admin setup while offline!
    needsSetup: false,
    cloudCheckFailed: !hasAnyAdmin,
    localOnlyUnsynced: false,
    cloudBootstrapInitialized: false,
    hasLocalAdminVault: hasAnyAdmin,
    envConfigured: false,
    envMasterPasswordSet: false,
    envGatePasscodeSet: false,
    hasCustomPortalPasscode: false,
    envSecurityPinSet: false,
    envMfaKeySet: false,
    pinRequired: offlinePinReq,
    hasPinConfigured: offlinePinConfigured,
    requirePinSetting: offlinePinReq,
    enforcePreGateLock: false,
    biometricConfigured,
    passkeyCount: getOfflineAdminPasskeys().length,
    hasRecoveryCodes
  };
};

const buildCloudAwareOfflineBootstrapFallback = async () => {
  if (isAdminGoogleUser(auth.currentUser)) {
    await pullAdminAuthFromCloud().catch(() => null);
  }
  const probe = await probeCloudAdminBootstrap();
  const refreshedLocalFallback = buildOfflineBootstrapFallback();
  const refreshedLocalHasVault = refreshedLocalFallback.hasLocalAdminVault;

  if (probe.status === 'initialized') {
    const cloudFlag = probe.flag;
    runtimePinRequiredFlag = cloudFlag.pinRequired;
    setOfflineAdminPinRequired(cloudFlag.pinRequired);
    return {
      ...refreshedLocalFallback,
      needsSetup: false,
      cloudCheckFailed: false,
      localOnlyUnsynced: false,
      cloudBootstrapInitialized: true,
      hasLocalAdminVault: refreshedLocalHasVault,
      pinRequired: cloudFlag.pinRequired,
      hasPinConfigured: cloudFlag.hasPinConfigured || refreshedLocalFallback.hasPinConfigured,
      requirePinSetting: cloudFlag.pinRequired,
      biometricConfigured: cloudFlag.biometricConfigured || refreshedLocalFallback.biometricConfigured,
      passkeyCount: Math.max(cloudFlag.passkeyCount, refreshedLocalFallback.passkeyCount),
      hasRecoveryCodes: cloudFlag.hasRecoveryCodes || refreshedLocalFallback.hasRecoveryCodes
    };
  }

  if (probe.status === 'not_initialized') {
    return {
      ...refreshedLocalFallback,
      // Only allow first-time setup when Firestore EXPLICITLY confirmed no admin exists yet
      needsSetup: !refreshedLocalHasVault,
      cloudCheckFailed: false,
      localOnlyUnsynced: refreshedLocalHasVault,
      cloudBootstrapInitialized: false,
      hasLocalAdminVault: refreshedLocalHasVault
    };
  }

  // probe.status === 'unreachable' -> Fail-closed! Never open first-time setup.
  return {
    ...refreshedLocalFallback,
    needsSetup: false,
    cloudCheckFailed: !refreshedLocalHasVault,
    localOnlyUnsynced: false,
    cloudBootstrapInitialized: false,
    hasLocalAdminVault: refreshedLocalHasVault
  };
};

export async function fetchAdminBootstrapStatus(): Promise<{
  backendAvailable: boolean;
  needsSetup: boolean;
  cloudCheckFailed?: boolean;
  localOnlyUnsynced?: boolean;
  cloudBootstrapInitialized?: boolean;
  hasLocalAdminVault?: boolean;
  envConfigured: boolean;
  envMasterPasswordSet: boolean;
  envGatePasscodeSet: boolean;
  hasCustomPortalPasscode: boolean;
  envSecurityPinSet: boolean;
  envMfaKeySet: boolean;
  pinRequired: boolean;
  hasPinConfigured: boolean;
  requirePinSetting: boolean;
  enforcePreGateLock: boolean;
  biometricConfigured: boolean;
  passkeyCount: number;
  hasRecoveryCodes: boolean;
}> {
  if (isDeviceOffline()) {
    return buildOfflineBootstrapFallback();
  }
  return coalescedCachedGet(
    'admin:bootstrap-status',
    async () => {
      try {
        const resp = await fetchWithTimeout('/api/admin/bootstrap-status', undefined, 3000);
        const data = await resp.json().catch(() => ({}));
        if (isOfflineOrGatewayFailure(resp, data) || !resp.ok || typeof data?.needsSetup !== 'boolean') {
          return buildCloudAwareOfflineBootstrapFallback();
        }
        const serverNeedsSetup = Boolean(data?.needsSetup);
        const envConfigured = Boolean(data?.envConfigured || data?.envMasterPasswordSet);
        if (isAdminGoogleUser(auth.currentUser) && (serverNeedsSetup || !hasAnyOfflineAdminConfigured())) {
          await pullAdminAuthFromCloud().catch(() => null);
        }
        const probe = await probeCloudAdminBootstrap();
        const cloudFlag = probe.status === 'initialized' ? probe.flag : null;
        const localHasVault = hasAnyOfflineAdminConfigured();

        // Auto-seed Firestore if server/local is already initialized and Google Admin is linked
        if (
          (!serverNeedsSetup || localHasVault) &&
          probe.status === 'not_initialized' &&
          localHasVault &&
          isAdminGoogleUser(auth.currentUser)
        ) {
          void pushAdminAuthToCloud().catch(() => false);
        }

        const serverCloudInitialized = Boolean(data?.cloudBootstrapInitialized);
        const serverCloudCheckFailed = Boolean(data?.cloudCheckFailed);
        const effectiveInitialized = !serverNeedsSetup || serverCloudInitialized || Boolean(cloudFlag?.initialized) || localHasVault;
        // Fail-closed: only allow first-time setup if Firestore explicitly confirmed not_initialized
        const cloudCheckFailed = !effectiveInitialized && (probe.status === 'unreachable' || serverCloudCheckFailed);
        const needsSetup = !effectiveInitialized && probe.status === 'not_initialized' && !serverCloudCheckFailed;
        const localOnlyUnsynced = localHasVault && probe.status === 'not_initialized' && !envConfigured;

        const pinReq =
          serverNeedsSetup && cloudFlag?.initialized
            ? Boolean(cloudFlag.pinRequired)
            : Boolean(data?.pinRequired || (serverNeedsSetup && isOfflineAdminPinRequired()));
        runtimePinRequiredFlag = pinReq;
        setOfflineAdminPinRequired(pinReq);
        const passkeyCount = Math.max(
          Number(data?.passkeyCount || 0),
          cloudFlag?.passkeyCount || 0,
          getOfflineAdminPasskeys().length
        );
        return {
          backendAvailable: true,
          needsSetup,
          cloudCheckFailed,
          localOnlyUnsynced,
          cloudBootstrapInitialized: Boolean(cloudFlag?.initialized || serverCloudInitialized),
          hasLocalAdminVault: localHasVault,
          envConfigured,
          envMasterPasswordSet: Boolean(data?.envMasterPasswordSet),
          envGatePasscodeSet: Boolean(data?.envGatePasscodeSet),
          hasCustomPortalPasscode: Boolean(data?.hasCustomPortalPasscode),
          envSecurityPinSet: Boolean(data?.envSecurityPinSet),
          envMfaKeySet: Boolean(data?.envMfaKeySet),
          pinRequired: pinReq,
          hasPinConfigured:
            Boolean(data?.hasPinConfigured) ||
            Boolean(cloudFlag?.hasPinConfigured) ||
            hasOfflineAdminPinConfigured(),
          requirePinSetting: Boolean(data?.requirePinSetting) || pinReq,
          enforcePreGateLock: Boolean(data?.enforcePreGateLock),
          biometricConfigured:
            Boolean(data?.biometricConfigured) ||
            Boolean(cloudFlag?.biometricConfigured) ||
            hasOfflineAdminBiometricConfigured(),
          passkeyCount,
          hasRecoveryCodes:
            Boolean(data?.hasRecoveryCodes) ||
            Boolean(cloudFlag?.hasRecoveryCodes) ||
            hasOfflineAdminRecoveryCodes()
        };
      } catch {
        return buildCloudAwareOfflineBootstrapFallback();
      }
    },
    2_500
  );
}

export interface AdminLoginProfile {
  id: string;
  name: string;
  username: string;
  role: 'SUPER_ADMIN' | 'ADMIN' | 'STAFF';
}

export async function fetchAdminLoginProfiles(allowDirectWhenUnlocked: boolean = false): Promise<AdminLoginProfile[]> {
  const gateToken = getAdminGateToken();
  const adminToken = getAdminBearerToken();
  const offlineGate = isOfflineAdminGateUnlocked();

  if (!allowDirectWhenUnlocked && !gateToken && !adminToken && !offlineGate) {
    return [];
  }

  try {
    if (!isDeviceOffline()) {
      const headers: Record<string, string> = {};
      if (adminToken) headers.Authorization = `Bearer ${adminToken}`;
      if (gateToken) headers['X-Admin-Gate'] = gateToken;
      const resp = await fetchWithTimeout('/api/admin/login-profiles', { headers }, 3500);
      const data = await resp.json().catch(() => ({}));
      if (resp.ok && data?.success && Array.isArray(data.profiles)) {
        return data.profiles as AdminLoginProfile[];
      }
      if (resp.status === 401 || resp.status === 403) {
        return [];
      }
    }
  } catch {
    // fall through only when device is offline and pre-gate is already unlocked
  }

  if (offlineGate || (adminToken && isDeviceOffline())) {
    return getAdminAccounts()
      .filter((a) => a.isActive !== false && (a.role === 'SUPER_ADMIN' || a.role === 'ADMIN' || a.role === 'STAFF'))
      .map((a) => ({
        id: a.id,
        name: a.name,
        username: a.username,
        role: a.role as 'SUPER_ADMIN' | 'ADMIN' | 'STAFF'
      }));
  }
  return [];
}

export interface VaultUserRecord extends RegisteredAccount {
  passwordHash?: string;
  updatedAt?: string;
}

export async function fetchAdminVaultFromServer(): Promise<{
  success: boolean;
  shops?: TailorShop[];
  users?: VaultUserRecord[];
  error?: string;
}> {
  const token = getAdminBearerToken();
  if (!token) return { success: false, error: 'جلسة الإدارة غير نشطة.' };
  try {
    const resp = await fetchWithTimeout('/api/admin/vault', {
      headers: { Authorization: `Bearer ${token}` }
    }, 8000);
    const data = await resp.json().catch(() => ({}));
    if (!resp.ok || !data?.success) {
      return { success: false, error: data?.error || 'تعذر قراءة خزينة الحسابات من الخادم.' };
    }
    return {
      success: true,
      shops: Array.isArray(data.shops) ? (data.shops as TailorShop[]) : [],
      users: Array.isArray(data.users) ? (data.users as VaultUserRecord[]) : []
    };
  } catch {
    return { success: false, error: 'تعذر الاتصال بالخادم.' };
  }
}

export async function restoreAdminVaultOnServer(payload: {
  mode?: 'merge' | 'replace';
  shops: TailorShop[];
  users: VaultUserRecord[];
}): Promise<{
  success: boolean;
  shops?: TailorShop[];
  users?: RegisteredAccount[];
  addedShops?: number;
  updatedShops?: number;
  addedUsers?: number;
  updatedUsers?: number;
  error?: string;
}> {
  const token = getAdminBearerToken();
  if (!token) return { success: false, error: 'جلسة الإدارة غير نشطة.' };
  try {
    const resp = await fetchWithTimeout('/api/admin/vault/restore', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`
      },
      body: JSON.stringify(payload)
    }, 10_000);
    const data = await resp.json().catch(() => ({}));
    if (!resp.ok || !data?.success) {
      return { success: false, error: data?.error || 'تعذر استعادة خزينة الحسابات على الخادم.' };
    }
    return {
      success: true,
      shops: Array.isArray(data.shops) ? (data.shops as TailorShop[]) : undefined,
      users: Array.isArray(data.users) ? (data.users as RegisteredAccount[]) : undefined,
      addedShops: Number(data.addedShops || 0),
      updatedShops: Number(data.updatedShops || 0),
      addedUsers: Number(data.addedUsers || 0),
      updatedUsers: Number(data.updatedUsers || 0)
    };
  } catch {
    return { success: false, error: 'تعذر الاتصال بالخادم.' };
  }
}

export async function claimAdminBootstrap(payload: {
  masterPassword: string;
  portalPasscode?: string;
  securityPin?: string;
  mfaKey?: string;
  passkey?: BiometricRegistrationResult;
  recoveryCodes?: string[];
}): Promise<{
  success: boolean;
  pinRequired?: boolean;
  hasCustomPortalPasscode?: boolean;
  biometricConfigured?: boolean;
  hasRecoveryCodes?: boolean;
  cloudSynced?: boolean;
  alreadyInitialized?: boolean;
  requiresGoogleAdmin?: boolean;
  error?: string;
}> {
  const cleanPass = normalizeNumericDigits(payload.masterPassword.trim());
  const cleanPortal = payload.portalPasscode ? normalizeNumericDigits(payload.portalPasscode.trim()) : '';
  const cleanPin = payload.securityPin ? normalizeNumericDigits(payload.securityPin).trim() : '';

  if (cleanPass.length < 6) {
    return { success: false, error: 'كلمة المرور يجب أن لا تقل عن 6 خانات.' };
  }
  if (cleanPortal && cleanPortal.length < 6) {
    return { success: false, error: 'كلمة مرور البوابة المبدئية يجب أن لا تقل عن 6 خانات.' };
  }
  if (cleanPin && !/^\d{4,8}$/.test(cleanPin)) {
    return { success: false, error: 'رمز PIN (في حال إدخاله) يجب أن يتكون من 4 إلى 8 أرقام.' };
  }

  const persistLocalBootstrapCaches = async () => {
    await cacheAdminGateOfflineVerifier(cleanPass);
    await cacheAdminRolePasswordOfflineVerifier(cleanPass, 'SUPER_ADMIN');
    cacheAdminUsernameMap('admin-super-primary', 'SUPER_ADMIN', ['xxgssar123@gmail.com']);
    if (cleanPortal) {
      await cacheAdminPortalPasscodeOfflineVerifier(cleanPortal);
    }
    if (cleanPin) {
      await cacheAdminPinOfflineVerifier(cleanPin, 'SUPER_ADMIN');
    }
    if (Array.isArray(payload.recoveryCodes) && payload.recoveryCodes.length > 0) {
      await cacheOfflineAdminRecoveryCodes(payload.recoveryCodes);
    }
  };

  // 1. Primary path: claim atomically on Express server (scrypt-hashed & locked once claimed)
  let serverClaimed = false;
  let serverPinRequired = Boolean(cleanPin);
  let serverHasCustomPortal = Boolean(cleanPortal);
  let serverRecovery = Boolean(payload.recoveryCodes?.length);
  if (!isDeviceOffline()) {
    try {
      const firebaseIdToken = isAdminGoogleUser(auth.currentUser)
        ? await auth.currentUser?.getIdToken().catch(() => '')
        : '';
      const resp = await fetchWithTimeout('/api/admin/bootstrap-claim', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(firebaseIdToken ? { 'X-Firebase-Admin-Token': firebaseIdToken } : {})
        },
        body: JSON.stringify({
          ...payload,
          masterPassword: cleanPass,
          ...(cleanPortal ? { portalPasscode: cleanPortal } : {}),
          ...(cleanPin ? { securityPin: cleanPin } : {})
        })
      }, 4000);
      const data = await resp.json().catch(() => ({}));
      if (resp.ok && data?.success) {
        serverClaimed = true;
        serverPinRequired = Boolean(data?.pinRequired);
        serverHasCustomPortal = Boolean(data?.hasCustomPortalPasscode || cleanPortal);
        serverRecovery = Boolean(data?.hasRecoveryCodes || payload.recoveryCodes?.length);
      } else if (resp.status === 409 || data?.alreadyInitialized) {
        invalidateCachedGet('admin:bootstrap-status');
        return {
          success: false,
          alreadyInitialized: true,
          error: data?.error || 'تم تعيين كلمة مرور السوبر أدمن مسبقاً. يرجى تسجيل الدخول.'
        };
      } else if (resp.status === 400) {
        return {
          success: false,
          error: data?.error || 'كلمة المرور غير صالحة.'
        };
      } else if (resp.status === 403 && !isAdminGoogleUser(auth.currentUser)) {
        return {
          success: false,
          requiresGoogleAdmin: true,
          error: data?.error || 'يرجى تأكيد حساب جوجل المعتمد للإدارة لإكمال التفعيل في بيئة الإنتاج.'
        };
      }
    } catch {
      // Fall through to cloud-backed bootstrap check if backend is unreachable
    }
  }

  if (serverClaimed) {
    runtimePinRequiredFlag = serverPinRequired;
    setOfflineAdminPinRequired(serverPinRequired);
    await persistLocalBootstrapCaches();
    let cloudSynced = false;
    if (!isDeviceOffline() && isAdminGoogleUser(auth.currentUser)) {
      cloudSynced = await pushAdminAuthToCloud().catch(() => false);
    }
    invalidateCachedGet('admin:bootstrap-status');
    return {
      success: true,
      pinRequired: serverPinRequired,
      hasCustomPortalPasscode: serverHasCustomPortal,
      biometricConfigured: false,
      hasRecoveryCodes: serverRecovery,
      cloudSynced
    };
  }

  // 2. Fallback for static/cloud-only deploys without Express backend: fail-closed via Firestore + Google Admin
  if (isDeviceOffline()) {
    return {
      success: false,
      error: 'يتطلب تعيين كلمة مرور السوبر أدمن لأول مرة اتصالاً بالإنترنت.'
    };
  }
  const probeBefore = await probeCloudAdminBootstrap();
  if (probeBefore.status === 'initialized') {
    return {
      success: false,
      alreadyInitialized: true,
      error: 'تم تفعيل كلمة مرور الإدارة مسبقاً على جهاز آخر. يرجى تسجيل الدخول.'
    };
  }
  if (!isAdminGoogleUser(auth.currentUser)) {
    return {
      success: false,
      requiresGoogleAdmin: true,
      error: 'يرجى تأكيد حساب جوجل المعتمد للإدارة (xxgssar123@gmail.com) لتثبيت كلمة المرور.'
    };
  }

  const pinRequired = Boolean(cleanPin);
  runtimePinRequiredFlag = pinRequired;
  setOfflineAdminPinRequired(pinRequired);
  await persistLocalBootstrapCaches();
  const cloudSynced = await pushAdminAuthToCloud().catch(() => false);
  if (!cloudSynced) {
    clearOfflineAdminVault();
    runtimePinRequiredFlag = null;
    invalidateCachedGet('admin:bootstrap-status');
    return {
      success: false,
      error: 'تعذر تثبيت كلمة المرور سحابياً. تحقق من الاتصال ثم أعد المحاولة.'
    };
  }
  invalidateCachedGet('admin:bootstrap-status');
  return {
    success: true,
    pinRequired,
    hasCustomPortalPasscode: Boolean(cleanPortal),
    biometricConfigured: false,
    hasRecoveryCodes: Boolean(payload.recoveryCodes?.length),
    cloudSynced: true
  };
}

function normalizeAdminLoginUsername(raw: string): string {
  return normalizeNumericDigits(raw.trim()).toLowerCase();
}

export async function loginAdminUnifiedOnServer(payload: {
  password: string;
  role?: 'SUPER_ADMIN' | 'ADMIN' | 'STAFF';
  adminId?: string;
  username?: string;
  pin?: string;
  mfaKey?: string;
}): Promise<{
  success: boolean;
  role?: AdminRole;
  adminId?: string;
  needsSetup?: boolean;
  needsCloudSync?: boolean;
  requiresPin?: boolean;
  isLocked?: boolean;
  isOfflineAuth?: boolean;
  remainingSeconds?: number;
  remainingAttempts?: number;
  error?: string;
}> {
  const cleanPass = normalizeNumericDigits(payload.password.trim());
  const cleanPin = payload.pin ? normalizeNumericDigits(payload.pin).trim() : '';
  const cleanUsername = payload.username ? payload.username.trim() : '';
  const normalizedUsername = cleanUsername ? normalizeAdminLoginUsername(cleanUsername) : '';
  const targetRole = payload.role || 'SUPER_ADMIN';
  const accounts = getAdminAccounts();
  const matchedAdmin =
    (payload.adminId ? accounts.find((a) => a.id === payload.adminId) : undefined) ||
    (normalizedUsername
      ? accounts.find(
          (a) =>
            a.username.toLowerCase() === normalizedUsername ||
            a.email?.toLowerCase() === normalizedUsername
        )
      : accounts.find((a) => a.role === targetRole && a.isActive));

  const tryOfflineUnified = async () => {
    const lock = getLockoutStatus('offline_admin_unified');
    if (lock.isLocked) {
      return {
        success: false,
        isLocked: true,
        remainingSeconds: lock.remainingSeconds,
        error: `بوابة الإدارة مقفلة مؤقتاً. يرجى الانتظار ${lock.remainingSeconds} ثانية.`
      };
    }
    if (matchedAdmin && matchedAdmin.isActive === false) {
      return {
        success: false,
        error: 'هذا الحساب الإداري معطل حالياً. يرجى مراجعة المدير العام الأعلى.'
      };
    }
    let res = await verifyAdminUnifiedOffline(
      cleanPass,
      matchedAdmin?.role || (cleanUsername ? undefined : targetRole),
      matchedAdmin?.id || payload.adminId,
      normalizedUsername || cleanUsername
    );
    if (!res.hasCached && !hasAnyOfflineAdminConfigured() && !isDeviceOffline()) {
      if (isAdminGoogleUser(auth.currentUser)) {
        const pullRes = await pullAdminAuthFromCloud().catch(() => null);
        if (pullRes?.hasVault) {
          res = await verifyAdminUnifiedOffline(
            cleanPass,
            matchedAdmin?.role || (cleanUsername ? undefined : targetRole),
            matchedAdmin?.id || payload.adminId,
            normalizedUsername || cleanUsername
          );
        }
      }
    }
    const resolvedRole = (matchedAdmin?.role || res.resolvedRole || targetRole) as AdminRole;
    const resolvedAccountId = matchedAdmin?.id || res.resolvedAccountId || `admin-${resolvedRole.toLowerCase()}`;
    if (!res.hasCached) {
      if (!hasAnyOfflineAdminConfigured()) {
        if (isDeviceOffline()) {
          return {
            success: false,
            error: 'الجهاز غير متصل بالإنترنت ولم تتم مزامنة بوابة الإدارة على هذا الجهاز بعد. اتصل بالإنترنت لتسجيل الدخول.'
          };
        }
        const probe = await probeCloudAdminBootstrap();
        if (probe.status === 'initialized') {
          return {
            success: false,
            needsCloudSync: true,
            error: 'تم تفعيل الإدارة مسبقاً على جهاز آخر. يرجى التحقق بحساب جوجل الخاص بالإدارة لمزامنة هذا الجهاز.'
          };
        }
        if (probe.status === 'unreachable') {
          return {
            success: false,
            error: 'تعذر التحقق من حالة الأمان السحابية حالياً. تحقق من الاتصال ثم أعد المحاولة.'
          };
        }
        return {
          success: false,
          needsSetup: true,
          error: 'لم تُعيّن بيانات دخول الإدارة بعد — يرجى إكمال التهيئة الأولية بحساب الإدارة المعتمد.'
        };
      }
      return {
        success: false,
        error: isDeviceOffline()
          ? 'الجهاز غير متصل بالإنترنت، ولم يتم حفظ بصمة دخول إدارية سابقة على هذا الجهاز. اتصل بالإنترنت أولاً.'
          : 'بيانات الدخول غير مطابقة أو لم تُفعّل لهذا الحساب على هذا المتصفح بعد. للمدير العام يمكنك الدخول مباشرة بحساب جوجل المعتمد.'
      };
    }
    if (!res.valid) {
      if (
        !isDeviceOffline() &&
        (resolvedAccountId === 'admin-super-primary' || normalizedUsername === SUPER_ADMIN_PRIMARY_EMAIL)
      ) {
        const probe = await probeCloudAdminBootstrap();
        if (probe.status === 'not_initialized') {
          return {
            success: false,
            needsSetup: true,
            error: 'لم يتم تثبيت كلمة مرور السوبر أدمن سحابياً بعد.'
          };
        }
      }
      const attempt = recordFailedAttempt('offline_admin_unified', normalizedUsername || matchedAdmin?.username || resolvedRole, true);
      return {
        success: false,
        isLocked: attempt.isLocked,
        remainingSeconds: attempt.remainingSeconds,
        remainingAttempts: attempt.remainingAttempts,
        error: attempt.isLocked
          ? 'تم استنفاد المحاولات. تم تعليق بوابة الإدارة مؤقتاً لمدة 60 ثانية.'
          : `كلمة المرور غير صحيحة. متبقي (${attempt.remainingAttempts}) محاولات.`
      };
    }
    if (isOfflineAdminPinRequired()) {
      if (!cleanPin) {
        return {
          success: false,
          requiresPin: true,
          error: 'يرجى إدخال رمز PIN الأمان لإكمال التحقق.'
        };
      }
      const pinRes = await verifyAdminPinOffline(cleanPin, resolvedRole);
      if (!pinRes.hasCached) {
        return {
          success: false,
          requiresPin: true,
          error: 'الجهاز غير متصل بالإنترنت، ولم يتم حفظ بصمة رمز PIN على هذا الجهاز بعد. يرجى الاتصال بالإنترنت لإتمام التحقق.'
        };
      }
      if (!pinRes.valid) {
        const attempt = recordFailedAttempt('offline_admin_unified', `PIN_${resolvedRole}`, true);
        return {
          success: false,
          requiresPin: true,
          isLocked: attempt.isLocked,
          remainingSeconds: attempt.remainingSeconds,
          remainingAttempts: attempt.remainingAttempts,
          error: attempt.isLocked
            ? 'تم تعليق الدخول مؤقتاً لتجاوز المحاولات.'
            : `رمز PIN غير صحيح. متبقي (${attempt.remainingAttempts}) محاولات.`
        };
      }
    }
    clearFailedAttempts('offline_admin_unified', normalizedUsername || matchedAdmin?.username || resolvedRole, true);
    setAdminGateToken(null);
    setOfflineAdminGateUnlocked(false);
    setOfflineVerifiedAdminSession({
      role: resolvedRole,
      adminId: resolvedAccountId,
      permissions: matchedAdmin?.permissions
    });
    return {
      success: true,
      role: resolvedRole,
      adminId: resolvedAccountId,
      isOfflineAuth: true
    };
  };

  if (isDeviceOffline()) {
    return tryOfflineUnified();
  }

  try {
    const resp = await fetchWithTimeout('/api/admin/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        password: cleanPass,
        ...(cleanUsername ? { username: cleanUsername } : { role: targetRole }),
        ...(payload.adminId ? { adminId: payload.adminId } : {}),
        pin: cleanPin || undefined,
        mfaKey: payload.mfaKey?.trim() || undefined
      })
    });
    const data = await resp.json().catch(() => ({}));
    if (isOfflineOrGatewayFailure(resp, data)) {
      return tryOfflineUnified();
    }
    if (!resp.ok || !data?.success || !data?.token) {
      // If this Express container doesn't hold local .data/admin-secrets.json (e.g., ephemeral container),
      // check Firestore bootstrap state. Only use cached offline verifier when cloud IS already initialized;
      // never let a stale localStorage entry block genuine first-time setup.
      if (data?.needsCloudSync || data?.cloudBootstrapInitialized || data?.needsSetup) {
        const probe = await probeCloudAdminBootstrap();
        if (probe.status === 'initialized' || data?.needsCloudSync || data?.cloudBootstrapInitialized) {
          if (hasAnyOfflineAdminConfigured()) {
            return tryOfflineUnified();
          }
          return {
            success: false,
            needsSetup: false,
            needsCloudSync: true,
            error: 'تم تفعيل الإدارة مسبقاً على جهاز آخر. يرجى التحقق بحساب جوجل الخاص بالإدارة لمزامنة هذا الجهاز.'
          };
        }
        if (probe.status === 'unreachable') {
          if (hasAnyOfflineAdminConfigured()) {
            return tryOfflineUnified();
          }
          return {
            success: false,
            needsSetup: false,
            error: 'تعذر التحقق من حالة الأمان السحابية حالياً. تحقق من الاتصال ثم أعد المحاولة.'
          };
        }
        return {
          success: false,
          needsSetup: true,
          needsCloudSync: false,
          error: data?.error || 'لم تتم تهيئة كلمة مرور الإدارة بعد.'
        };
      }
      return {
        success: false,
        needsSetup: Boolean(data?.needsSetup),
        needsCloudSync: Boolean(data?.needsCloudSync),
        requiresPin: Boolean(data?.requiresPin),
        isLocked: Boolean(data?.isLocked),
        remainingSeconds: Number(data?.remainingSeconds || 0),
        remainingAttempts: typeof data?.remainingAttempts === 'number' ? data.remainingAttempts : undefined,
        error: data?.error || 'تعذر تسجيل الدخول للإدارة.'
      };
    }

    const pinReq = Boolean(data?.pinRequired);
    runtimePinRequiredFlag = pinReq;
    setOfflineAdminPinRequired(pinReq);
    setAdminGateToken(null);
    setOfflineAdminGateUnlocked(false);

    if (data.adminProfile && data.adminProfile.id) {
      const incomingProfile = data.adminProfile as AdminAccount;
      const existingList = getAdminAccounts();
      const idx = existingList.findIndex((a) => a.id === incomingProfile.id);
      const nextList =
        idx >= 0
          ? existingList.map((a, i) => (i === idx ? { ...a, ...incomingProfile } : a))
          : [...existingList, incomingProfile];
      syncAdminAccountsFromServer(nextList);
    }

    setVerifiedAdminSessionFromServer({
      token: data.token,
      role: data.role as AdminRole,
      adminId: data.adminId || matchedAdmin?.id || `admin-${targetRole.toLowerCase()}`,
      expiresAt: Number(data.expiresAt) || Date.now() + 8 * 60 * 60 * 1000,
      permissions: (data.permissions || []) as AdminPermission[],
      adminProfile: data.adminProfile as AdminAccount | undefined
    });

    const resolvedAdminId = String(data.adminId || data.adminProfile?.id || matchedAdmin?.id || `admin-${String(data.role).toLowerCase()}`);
    const resolvedServerRole = data.role as AdminRole;
    cacheAdminUsernameMap(resolvedAdminId, resolvedServerRole, [
      cleanUsername,
      normalizedUsername,
      data.adminProfile?.username,
      data.adminProfile?.email
    ]);

    if (data.adminProfile?.hasCustomPassword && resolvedAdminId) {
      await cacheAdminAccountPasswordOfflineVerifier(cleanPass, resolvedAdminId);
    } else {
      clearAdminAccountPasswordOfflineVerifier(resolvedAdminId);
      await cacheAdminRolePasswordOfflineVerifier(cleanPass, resolvedServerRole);
      if (resolvedServerRole === 'SUPER_ADMIN') {
        await cacheAdminGateOfflineVerifier(cleanPass);
      }
    }
    if (cleanPin) {
      await cacheAdminPinOfflineVerifier(cleanPin, resolvedServerRole);
    }
    if (isAdminGoogleUser(auth.currentUser)) {
      void pushAdminAuthToCloud().catch(() => false);
    }
    return {
      success: true,
      role: resolvedServerRole,
      adminId: resolvedAdminId
    };
  } catch {
    return tryOfflineUnified();
  }
}

// ============================================================================
// ADMIN BIOMETRIC (WEBAUTHN PASSKEY) & RECOVERY CODE AUTHENTICATION
// ============================================================================

export interface AdminPasskeySummary {
  id: string;
  adminId: string;
  role: AdminRole;
  label: string;
  createdAt: string;
  lastUsedAt?: string;
}

export async function fetchAdminPasskeysOverview(): Promise<{
  passkeys: AdminPasskeySummary[];
  recoveryCodesCount: number;
  hasRecoveryCodes: boolean;
}> {
  const localPasskeys: AdminPasskeySummary[] = getOfflineAdminPasskeys().map((p) => ({
    id: p.id,
    adminId: p.adminId,
    role: p.role,
    label: p.label,
    createdAt: p.createdAt,
    lastUsedAt: p.lastUsedAt
  }));
  const token = getAdminBearerToken();
  if (!token || isDeviceOffline()) {
    return {
      passkeys: localPasskeys,
      recoveryCodesCount: hasOfflineAdminRecoveryCodes() ? 4 : 0,
      hasRecoveryCodes: hasOfflineAdminRecoveryCodes()
    };
  }
  try {
    const resp = await fetchWithTimeout('/api/admin/passkeys', {
      headers: { Authorization: `Bearer ${token}` }
    });
    const data = await resp.json().catch(() => ({}));
    if (isOfflineOrGatewayFailure(resp, data) || !resp.ok || !data?.success) {
      return {
        passkeys: localPasskeys,
        recoveryCodesCount: hasOfflineAdminRecoveryCodes() ? 4 : 0,
        hasRecoveryCodes: hasOfflineAdminRecoveryCodes()
      };
    }
    const serverList = Array.isArray(data.passkeys) ? (data.passkeys as AdminPasskeySummary[]) : [];
    const mergedMap = new Map<string, AdminPasskeySummary>();
    for (const pk of serverList) {
      if (pk?.id) mergedMap.set(pk.id, pk);
    }
    for (const pk of localPasskeys) {
      if (pk?.id && !mergedMap.has(pk.id)) mergedMap.set(pk.id, pk);
    }
    return {
      passkeys: Array.from(mergedMap.values()),
      recoveryCodesCount: Number(data.recoveryCodesCount || 0) || (hasOfflineAdminRecoveryCodes() ? 4 : 0),
      hasRecoveryCodes: Number(data.recoveryCodesCount || 0) > 0 || hasOfflineAdminRecoveryCodes()
    };
  } catch {
    return {
      passkeys: localPasskeys,
      recoveryCodesCount: hasOfflineAdminRecoveryCodes() ? 4 : 0,
      hasRecoveryCodes: hasOfflineAdminRecoveryCodes()
    };
  }
}

export async function registerAdminBiometricPasskey(customLabel?: string): Promise<{
  success: boolean;
  passkey?: AdminPasskeySummary;
  error?: string;
}> {
  const activeSession = getVerifiedAdminSession();
  const token = getAdminBearerToken();
  if (!token && !isOfflineAdminSessionActive()) {
    return { success: false, error: 'يرجى تسجيل الدخول كمدير عام أولاً لتفعيل البصمة.' };
  }
  if (activeSession?.role !== 'SUPER_ADMIN') {
    return { success: false, error: 'تفعيل البصمة الإدارية مخصص للمدير العام الأعلى فقط.' };
  }

  let reg: BiometricRegistrationResult;
  try {
    const existingIds = getOfflineAdminPasskeys().map((p) => p.id);
    reg = await registerAdminBiometricCredential({
      username: activeSession?.admin?.username || 'superadmin',
      displayName: activeSession?.admin?.name || 'المدير العام — غُرزة',
      excludeCredentialIds: existingIds
    });
  } catch (err) {
    return { success: false, error: mapWebAuthnErrorToArabic(err) };
  }

  const label = (customLabel || reg.deviceLabel || 'جهاز الإدارة الموثوق').trim();
  const localEntry: OfflinePasskeyCredential = {
    id: reg.credentialId,
    publicKeySpkiB64: reg.publicKeySpkiB64,
    alg: reg.algorithm,
    adminId: activeSession?.admin?.id || 'admin-super-primary',
    role: 'SUPER_ADMIN',
    label,
    createdAt: new Date().toISOString()
  };

  if (!token || isDeviceOffline()) {
    saveOfflineAdminPasskey(localEntry);
    if (!isDeviceOffline() && isAdminGoogleUser(auth.currentUser)) {
      await pushAdminAuthToCloud().catch(() => false);
    }
    invalidateCachedGet('admin:bootstrap-status');
    return {
      success: true,
      passkey: {
        id: localEntry.id,
        adminId: localEntry.adminId,
        role: localEntry.role,
        label: localEntry.label,
        createdAt: localEntry.createdAt
      }
    };
  }

  try {
    const resp = await fetchWithTimeout('/api/admin/passkey/register', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`
      },
      body: JSON.stringify({
        credentialId: reg.credentialId,
        publicKeySpkiB64: reg.publicKeySpkiB64,
        algorithm: reg.algorithm,
        deviceLabel: label
      })
    });
    const data = await resp.json().catch(() => ({}));
    if (isOfflineOrGatewayFailure(resp, data)) {
      saveOfflineAdminPasskey(localEntry);
      if (isAdminGoogleUser(auth.currentUser)) {
        await pushAdminAuthToCloud().catch(() => false);
      }
      invalidateCachedGet('admin:bootstrap-status');
      return {
        success: true,
        passkey: {
          id: localEntry.id,
          adminId: localEntry.adminId,
          role: localEntry.role,
          label: localEntry.label,
          createdAt: localEntry.createdAt
        }
      };
    }
    if (!resp.ok || !data?.success) {
      return { success: false, error: data?.error || 'تعذر حفظ بصمة الجهاز على الخادم.' };
    }
    saveOfflineAdminPasskey(localEntry);
    if (isAdminGoogleUser(auth.currentUser)) {
      await pushAdminAuthToCloud().catch(() => false);
    }
    invalidateCachedGet('admin:bootstrap-status');
    return {
      success: true,
      passkey: {
        id: localEntry.id,
        adminId: localEntry.adminId,
        role: localEntry.role,
        label: localEntry.label,
        createdAt: localEntry.createdAt
      }
    };
  } catch {
    saveOfflineAdminPasskey(localEntry);
    if (!isDeviceOffline() && isAdminGoogleUser(auth.currentUser)) {
      await pushAdminAuthToCloud().catch(() => false);
    }
    invalidateCachedGet('admin:bootstrap-status');
    return {
      success: true,
      passkey: {
        id: localEntry.id,
        adminId: localEntry.adminId,
        role: localEntry.role,
        label: localEntry.label,
        createdAt: localEntry.createdAt
      }
    };
  }
}

export async function removeAdminBiometricPasskey(credentialId: string): Promise<{
  success: boolean;
  error?: string;
}> {
  const token = getAdminBearerToken();
  if (!token && !isOfflineAdminSessionActive()) {
    return { success: false, error: 'الجلسة غير نشطة.' };
  }
  if (!token || isDeviceOffline()) {
    removeOfflineAdminPasskey(credentialId);
    if (!isDeviceOffline() && isAdminGoogleUser(auth.currentUser)) {
      await pushAdminAuthToCloud().catch(() => false);
    }
    invalidateCachedGet('admin:bootstrap-status');
    return { success: true };
  }
  try {
    const resp = await fetchWithTimeout(`/api/admin/passkey/${encodeURIComponent(credentialId)}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${token}` }
    });
    const data = await resp.json().catch(() => ({}));
    if (isOfflineOrGatewayFailure(resp, data)) {
      removeOfflineAdminPasskey(credentialId);
      if (isAdminGoogleUser(auth.currentUser)) {
        await pushAdminAuthToCloud().catch(() => false);
      }
      invalidateCachedGet('admin:bootstrap-status');
      return { success: true };
    }
    if (!resp.ok || !data?.success) {
      return { success: false, error: data?.error || 'تعذر حذف البصمة من الخادم.' };
    }
    removeOfflineAdminPasskey(credentialId);
    if (isAdminGoogleUser(auth.currentUser)) {
      await pushAdminAuthToCloud().catch(() => false);
    }
    invalidateCachedGet('admin:bootstrap-status');
    return { success: true };
  } catch {
    removeOfflineAdminPasskey(credentialId);
    if (!isDeviceOffline() && isAdminGoogleUser(auth.currentUser)) {
      await pushAdminAuthToCloud().catch(() => false);
    }
    invalidateCachedGet('admin:bootstrap-status');
    return { success: true };
  }
}

export async function tryBridgeServerAdminSessionFromFirebase(): Promise<{
  bridged: boolean;
  session?: AdminSession;
}> {
  if (isDeviceOffline()) return { bridged: false };
  const currentFbUser = auth.currentUser;
  if (!currentFbUser || !isAdminGoogleUser(currentFbUser)) {
    return { bridged: false };
  }
  try {
    const idToken = await currentFbUser.getIdToken();
    if (!idToken) return { bridged: false };
    const resp = await fetchWithTimeout(
      '/api/admin/cloud-session-bridge',
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Firebase-Admin-Token': idToken
        }
      },
      5000
    );
    const data = await resp.json().catch(() => ({}));
    if (!resp.ok || !data?.success || !data?.token || !data?.role) {
      return { bridged: false };
    }
    const session = setVerifiedAdminSessionFromServer({
      token: String(data.token),
      role: data.role as AdminRole,
      adminId: String(data.adminId || 'admin-super-primary'),
      expiresAt: Number(data.expiresAt) || Date.now() + 4 * 60 * 60 * 1000,
      permissions: Array.isArray(data.permissions) ? data.permissions : ROLE_DEFAULT_PERMISSIONS[data.role as AdminRole],
      adminProfile: data.adminProfile
    });
    return { bridged: true, session };
  } catch {
    return { bridged: false };
  }
}

export async function loginAdminWithVerifiedGoogle(): Promise<{
  success: boolean;
  role?: AdminRole;
  adminId?: string;
  email?: string;
  isLocked?: boolean;
  remainingSeconds?: number;
  unauthorizedDomainHost?: string;
  error?: string;
}> {
  const lock = getLockoutStatus('offline_admin_unified');
  if (lock.isLocked) {
    return {
      success: false,
      isLocked: true,
      remainingSeconds: lock.remainingSeconds,
      error: `بوابة الإدارة مقفلة مؤقتاً. يرجى الانتظار ${lock.remainingSeconds} ثانية.`
    };
  }

  if (isDeviceOffline()) {
    return {
      success: false,
      error: 'يتطلب الدخول السريع بحساب جوجل اتصالاً بالإنترنت. يمكنك الدخول بكلمة المرور أو رمز PIN.'
    };
  }

  let fbUser = auth.currentUser;
  if (!fbUser || !isAdminGoogleUser(fbUser)) {
    const gRes = await signInWithGooglePopup();
    if (!gRes.success || !gRes.user) {
      return {
        success: false,
        unauthorizedDomainHost:
          gRes.code === 'auth/unauthorized-domain' && typeof window !== 'undefined'
            ? window.location.hostname
            : undefined,
        error: gRes.error || 'يرجى تأكيد حساب جوجل المعتمد للإدارة للمتابعة.'
      };
    }
    fbUser = gRes.user;
  }

  if (!isAdminGoogleUser(fbUser)) {
    const attempt = recordFailedAttempt('offline_admin_unified', 'GOOGLE_ADMIN_BRIDGE', true);
    return {
      success: false,
      isLocked: attempt.isLocked,
      remainingSeconds: attempt.remainingSeconds,
      error: `الحساب (${fbUser.email || ''}) غير مصرح لإدارة المنصة. استخدم بريد الإدارة المعتمد أو كلمة المرور.`
    };
  }

  await pullAdminAuthFromCloud().catch(() => {});
  cacheAdminUsernameMap('admin-super-primary', 'SUPER_ADMIN', [
    SUPER_ADMIN_PRIMARY_EMAIL,
    fbUser.email || undefined
  ]);

  const bridged = await tryBridgeServerAdminSessionFromFirebase();
  if (bridged.bridged && bridged.session) {
    clearFailedAttempts('offline_admin_unified', 'GOOGLE_ADMIN_BRIDGE', true);
    setAdminGateToken(null);
    setOfflineAdminGateUnlocked(false);
    return {
      success: true,
      role: bridged.session.role,
      adminId: bridged.session.admin.id,
      email: fbUser.email || undefined
    };
  }

  // Static/Netlify hosting (no Express backend): Firebase Auth has already verified
  // emailVerified + allowlisted Super Admin Google account, and Firestore rules enforce
  // token-based admin authorization on every read/write.
  clearFailedAttempts('offline_admin_unified', 'GOOGLE_ADMIN_BRIDGE', true);
  setAdminGateToken(null);
  setOfflineAdminGateUnlocked(false);
  const firebaseVerifiedSession = setOfflineVerifiedAdminSession({
    role: 'SUPER_ADMIN',
    adminId: 'admin-super-primary',
    permissions: ROLE_DEFAULT_PERMISSIONS.SUPER_ADMIN
  });
  return {
    success: true,
    role: firebaseVerifiedSession.role,
    adminId: firebaseVerifiedSession.admin.id,
    email: fbUser.email || undefined
  };
}

export async function resetSuperAdminPasswordWithGoogle(newPassword: string): Promise<{
  success: boolean;
  role?: AdminRole;
  adminId?: string;
  unauthorizedDomainHost?: string;
  error?: string;
}> {
  const cleanPass = normalizeNumericDigits(newPassword.trim());
  if (cleanPass.length < 6) {
    return { success: false, error: 'كلمة المرور يجب أن لا تقل عن 6 خانات.' };
  }
  if (isDeviceOffline()) {
    return { success: false, error: 'يتطلب تعيين كلمة المرور الجديدة اتصالاً بالإنترنت.' };
  }

  let fbUser = auth.currentUser;
  if (!fbUser || !isAdminGoogleUser(fbUser)) {
    const gRes = await signInWithGooglePopup();
    if (!gRes.success || !gRes.user) {
      return {
        success: false,
        unauthorizedDomainHost:
          gRes.code === 'auth/unauthorized-domain' && typeof window !== 'undefined'
            ? window.location.hostname
            : undefined,
        error: gRes.error || 'يرجى تأكيد حساب جوجل المعتمد (xxgssar123@gmail.com) لتعيين كلمة المرور الجديدة.'
      };
    }
    fbUser = gRes.user;
  }

  if (!isAdminGoogleUser(fbUser)) {
    return {
      success: false,
      error: `الحساب (${fbUser.email || ''}) غير مصرح لتعيين كلمة مرور السوبر أدمن.`
    };
  }

  // Persist new salted PBKDF2 hash locally & push to Firestore (overwrites old vault hash)
  clearAdminAccountPasswordOfflineVerifier('admin-super-primary');
  await cacheAdminGateOfflineVerifier(cleanPass);
  await cacheAdminRolePasswordOfflineVerifier(cleanPass, 'SUPER_ADMIN');
  cacheAdminUsernameMap('admin-super-primary', 'SUPER_ADMIN', [
    SUPER_ADMIN_PRIMARY_EMAIL,
    fbUser.email || undefined
  ]);
  runtimePinRequiredFlag = false;
  setOfflineAdminPinRequired(false);

  const cloudSaved = await pushAdminAuthToCloud().catch(() => false);

  // Sync with Express server if running (AI Studio preview / Node deployment)
  let serverSessionIssued = false;
  try {
    const idToken = await fbUser.getIdToken();
    if (idToken) {
      const resp = await fetchWithTimeout(
        '/api/admin/cloud-reset-password',
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'X-Firebase-Admin-Token': idToken
          },
          body: JSON.stringify({ newPassword: cleanPass })
        },
        6000
      );
      const data = await resp.json().catch(() => ({}));
      if (resp.ok && data?.success && data?.token) {
        setVerifiedAdminSessionFromServer({
          token: String(data.token),
          role: (data.role as AdminRole) || 'SUPER_ADMIN',
          adminId: String(data.adminId || 'admin-super-primary'),
          expiresAt: Number(data.expiresAt) || Date.now() + 8 * 60 * 60 * 1000,
          permissions: Array.isArray(data.permissions)
            ? data.permissions
            : ROLE_DEFAULT_PERMISSIONS.SUPER_ADMIN,
          adminProfile: data.adminProfile
        });
        serverSessionIssued = true;
      }
    }
  } catch {
    // Static/Netlify hosting without Express backend — handled cleanly below
  }

  if (!serverSessionIssued && !cloudSaved) {
    return {
      success: false,
      error: 'تعذر حفظ كلمة المرور الجديدة سحابياً. تحقق من الاتصال وأعد المحاولة.'
    };
  }

  clearFailedAttempts('offline_admin_unified', SUPER_ADMIN_PRIMARY_EMAIL, true);
  clearFailedAttempts('offline_admin_unified', 'SUPER_ADMIN', true);
  setAdminGateToken(null);
  setOfflineAdminGateUnlocked(false);
  invalidateCachedGet('admin:bootstrap-status');

  if (!serverSessionIssued) {
    setOfflineVerifiedAdminSession({
      role: 'SUPER_ADMIN',
      adminId: 'admin-super-primary',
      permissions: ROLE_DEFAULT_PERMISSIONS.SUPER_ADMIN
    });
  }

  return {
    success: true,
    role: 'SUPER_ADMIN',
    adminId: 'admin-super-primary'
  };
}

export async function loginAdminBiometricOnServer(): Promise<{
  success: boolean;
  role?: AdminRole;
  adminId?: string;
  needsCloudSync?: boolean;
  biometricDeviceMismatch?: boolean;
  isLocked?: boolean;
  isOfflineAuth?: boolean;
  remainingSeconds?: number;
  remainingAttempts?: number;
  error?: string;
}> {
  const lock = getLockoutStatus('offline_admin_unified');
  if (lock.isLocked) {
    return {
      success: false,
      isLocked: true,
      remainingSeconds: lock.remainingSeconds,
      error: `بوابة الإدارة مقفلة مؤقتاً. يرجى الانتظار ${lock.remainingSeconds} ثانية.`
    };
  }

  let localPasskeys = getOfflineAdminPasskeys();

  const completeLocalPasskeyAssertion = async (
    matchedCred: OfflinePasskeyCredential,
    promptOut: {
      assertion: {
        credentialId: string;
        clientDataJSONB64: string;
        authenticatorDataB64: string;
        signatureB64: string;
      };
      expectedChallengeB64: string;
    }
  ) => {
    const ok = await verifyBiometricAssertionLocally({
      assertion: promptOut.assertion,
      expectedChallengeB64: promptOut.expectedChallengeB64,
      publicKeySpkiB64: matchedCred.publicKeySpkiB64,
      algorithm: matchedCred.alg
    });
    if (!ok) {
      const attempt = recordFailedAttempt('offline_admin_unified', 'BIOMETRIC_LOCAL', true);
      return {
        success: false,
        isLocked: attempt.isLocked,
        remainingSeconds: attempt.remainingSeconds,
        remainingAttempts: attempt.remainingAttempts,
        error: 'تعذر التحقق من توقيع البصمة. حاول مرة أخرى أو استخدم كلمة المرور.'
      };
    }

    const accounts = getAdminAccounts();
    const matchedAdmin = accounts.find((a) => a.id === matchedCred.adminId) || accounts.find((a) => a.role === 'SUPER_ADMIN');
    if (matchedAdmin && matchedAdmin.isActive === false) {
      return { success: false, error: 'الحساب الإداري معطل حالياً.' };
    }

    clearFailedAttempts('offline_admin_unified', 'BIOMETRIC_LOCAL', true);
    touchOfflineAdminPasskeyUsage(matchedCred.id);
    if (!isDeviceOffline() && isAdminGoogleUser(auth.currentUser)) {
      void pushAdminAuthToCloud().catch(() => false);
    }
    setAdminGateToken(null);
    setOfflineAdminGateUnlocked(false);
    const resolvedRole = (matchedAdmin?.role || matchedCred.role || 'SUPER_ADMIN') as AdminRole;
    const resolvedId = matchedAdmin?.id || matchedCred.adminId || 'admin-super-primary';

    // Upgrade seamlessly to a real HMAC-signed server session when authorized Google Admin is active
    const bridged = await tryBridgeServerAdminSessionFromFirebase();
    if (bridged.bridged && bridged.session) {
      return {
        success: true,
        role: bridged.session.role,
        adminId: bridged.session.admin.id,
        isOfflineAuth: false
      };
    }

    setOfflineVerifiedAdminSession({
      role: resolvedRole,
      adminId: resolvedId,
      permissions: matchedAdmin?.permissions
    });
    return {
      success: true,
      role: resolvedRole,
      adminId: resolvedId,
      isOfflineAuth: true
    };
  };

  const tryOfflineBiometric = async () => {
    if (localPasskeys.length === 0 && !isDeviceOffline()) {
      if (isAdminGoogleUser(auth.currentUser)) {
        await pullAdminAuthFromCloud().catch(() => null);
        localPasskeys = getOfflineAdminPasskeys();
      }
      if (localPasskeys.length === 0) {
        const probe = await probeCloudAdminBootstrap();
        if (probe.status === 'initialized') {
          return {
            success: false,
            needsCloudSync: true,
            error: 'تم تفعيل الإدارة مسبقاً على جهاز آخر. يرجى المزامنة بحساب جوجل الخاص بالإدارة أولاً.'
          };
        }
        if (probe.status === 'unreachable') {
          return {
            success: false,
            error: 'تعذر التحقق من حالة الأمان السحابية حالياً. تحقق من الاتصال ثم أعد المحاولة.'
          };
        }
      }
    }
    if (localPasskeys.length === 0) {
      return {
        success: false,
        error: 'لا توجد بصمة مسجلة على هذا المتصفح بعد. سجّل الدخول بكلمة المرور أو رمز الاسترداد أولاً.'
      };
    }
    let promptOut;
    try {
      promptOut = await requestAdminBiometricAssertion({
        credentialIds: localPasskeys.map((p) => p.id)
      });
    } catch (err) {
      const errName = (err as { name?: string })?.name || '';
      const isMismatch = errName === 'NotAllowedError' || errName === 'InvalidStateError';
      return {
        success: false,
        biometricDeviceMismatch: isMismatch,
        error: isMismatch
          ? 'لم يتم العثور على مفتاح هذه البصمة في هذا الجهاز (قد تكون مسجلة على جهاز آخر). يمكنك الدخول بكلمة المرور الاحتياطية ثم تسجيل بصمة هذا الجهاز.'
          : mapWebAuthnErrorToArabic(err)
      };
    }

    const matchedCred = localPasskeys.find((p) => p.id === promptOut.assertion.credentialId);
    if (!matchedCred) {
      const attempt = recordFailedAttempt('offline_admin_unified', 'BIOMETRIC_LOCAL', true);
      return {
        success: false,
        isLocked: attempt.isLocked,
        remainingSeconds: attempt.remainingSeconds,
        remainingAttempts: attempt.remainingAttempts,
        error: 'البصمة المستخدمة غير مسجلة في هذا المتصفح.'
      };
    }

    return completeLocalPasskeyAssertion(matchedCred, promptOut);
  };

  if (isDeviceOffline()) {
    return tryOfflineBiometric();
  }

  try {
    const chResp = await fetchWithTimeout('/api/admin/passkey/challenge', { method: 'POST' }, 3000);
    const chData = await chResp.json().catch(() => ({}));
    if (isOfflineOrGatewayFailure(chResp, chData) || !chResp.ok || !chData?.challengeB64 || !chData?.challengeToken) {
      return tryOfflineBiometric();
    }

    const serverIds: string[] = Array.isArray(chData.credentials)
      ? chData.credentials.map((c: { id?: string }) => String(c.id || '')).filter(Boolean)
      : [];
    // If this Express container has no local passkeys (e.g. shared/preview container),
    // use the Firestore/offline biometric path seamlessly.
    if (serverIds.length === 0) {
      return tryOfflineBiometric();
    }

    const allowedIds = Array.from(new Set([...serverIds, ...localPasskeys.map((p) => p.id)]));

    let promptOut;
    try {
      promptOut = await requestAdminBiometricAssertion({
        credentialIds: allowedIds,
        challengeB64: String(chData.challengeB64)
      });
    } catch (err) {
      const errName = (err as { name?: string })?.name || '';
      const isMismatch = errName === 'NotAllowedError' || errName === 'InvalidStateError';
      return {
        success: false,
        biometricDeviceMismatch: isMismatch,
        error: isMismatch
          ? 'لم يتم العثور على مفتاح هذه البصمة في هذا الجهاز (قد تكون مسجلة على جهاز آخر). يمكنك الدخول بكلمة المرور الاحتياطية ثم تسجيل بصمة هذا الجهاز.'
          : mapWebAuthnErrorToArabic(err)
      };
    }

    const matchedLocalBeforeServer = localPasskeys.find((p) => p.id === promptOut.assertion.credentialId);
    if (!serverIds.includes(promptOut.assertion.credentialId) && matchedLocalBeforeServer) {
      return completeLocalPasskeyAssertion(matchedLocalBeforeServer, promptOut);
    }

    const loginResp = await fetchWithTimeout('/api/admin/passkey/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        challengeToken: chData.challengeToken,
        ...promptOut.assertion
      })
    });
    const data = await loginResp.json().catch(() => ({}));
    if (isOfflineOrGatewayFailure(loginResp, data)) {
      const localMatch = localPasskeys.find((p) => p.id === promptOut.assertion.credentialId);
      if (localMatch) {
        return completeLocalPasskeyAssertion(localMatch, promptOut);
      }
      return tryOfflineBiometric();
    }
    if (!loginResp.ok || !data?.success || !data?.token) {
      // If the credential came from the cloud/local vault rather than this Express disk, verify locally
      const localMatch = localPasskeys.find((p) => p.id === promptOut.assertion.credentialId);
      if (localMatch && loginResp.status === 401) {
        return completeLocalPasskeyAssertion(localMatch, promptOut);
      }
      return {
        success: false,
        isLocked: Boolean(data?.isLocked),
        remainingSeconds: Number(data?.remainingSeconds || 0),
        remainingAttempts: typeof data?.remainingAttempts === 'number' ? data.remainingAttempts : undefined,
        error: data?.error || 'تعذر تسجيل الدخول بالبصمة.'
      };
    }

    const pinReq = Boolean(data?.pinRequired);
    runtimePinRequiredFlag = pinReq;
    setOfflineAdminPinRequired(pinReq);
    setAdminGateToken(null);
    setOfflineAdminGateUnlocked(false);
    touchOfflineAdminPasskeyUsage(promptOut.assertion.credentialId);

    if (data.adminProfile && data.adminProfile.id) {
      const incomingProfile = data.adminProfile as AdminAccount;
      const existingList = getAdminAccounts();
      const idx = existingList.findIndex((a) => a.id === incomingProfile.id);
      const nextList =
        idx >= 0
          ? existingList.map((a, i) => (i === idx ? { ...a, ...incomingProfile } : a))
          : [...existingList, incomingProfile];
      syncAdminAccountsFromServer(nextList);
    }

    setVerifiedAdminSessionFromServer({
      token: data.token,
      role: data.role as AdminRole,
      adminId: data.adminId || 'admin-super-primary',
      expiresAt: Number(data.expiresAt) || Date.now() + 8 * 60 * 60 * 1000,
      permissions: (data.permissions || []) as AdminPermission[],
      adminProfile: data.adminProfile as AdminAccount | undefined
    });

    if (isAdminGoogleUser(auth.currentUser)) {
      void pushAdminAuthToCloud().catch(() => false);
    }

    return {
      success: true,
      role: data.role as AdminRole,
      adminId: String(data.adminId || 'admin-super-primary')
    };
  } catch {
    return tryOfflineBiometric();
  }
}

export async function regenerateAdminRecoveryCodesOnServer(): Promise<{
  success: boolean;
  codes?: string[];
  error?: string;
}> {
  const activeSession = getVerifiedAdminSession();
  const token = getAdminBearerToken();
  if (!token && !isOfflineAdminSessionActive()) {
    return { success: false, error: 'يرجى تسجيل الدخول كمدير عام أولاً.' };
  }
  if (activeSession?.role !== 'SUPER_ADMIN') {
    return { success: false, error: 'إنشاء أكواد الاسترداد مخصص للمدير العام الأعلى فقط.' };
  }

  const freshCodes = generateRecoveryCodes(4);
  if (!token || isDeviceOffline()) {
    await cacheOfflineAdminRecoveryCodes(freshCodes);
    if (!isDeviceOffline() && isAdminGoogleUser(auth.currentUser)) {
      await pushAdminAuthToCloud().catch(() => false);
    }
    invalidateCachedGet('admin:bootstrap-status');
    return { success: true, codes: freshCodes };
  }

  try {
    const resp = await fetchWithTimeout('/api/admin/recovery-codes/regenerate', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`
      },
      body: JSON.stringify({ codes: freshCodes })
    });
    const data = await resp.json().catch(() => ({}));
    if (isOfflineOrGatewayFailure(resp, data)) {
      await cacheOfflineAdminRecoveryCodes(freshCodes);
      if (isAdminGoogleUser(auth.currentUser)) {
        await pushAdminAuthToCloud().catch(() => false);
      }
      invalidateCachedGet('admin:bootstrap-status');
      return { success: true, codes: freshCodes };
    }
    if (!resp.ok || !data?.success) {
      return { success: false, error: data?.error || 'تعذر حفظ أكواد الاسترداد على الخادم.' };
    }
    const finalCodes = Array.isArray(data.codes) ? (data.codes as string[]) : freshCodes;
    await cacheOfflineAdminRecoveryCodes(finalCodes);
    if (isAdminGoogleUser(auth.currentUser)) {
      await pushAdminAuthToCloud().catch(() => false);
    }
    invalidateCachedGet('admin:bootstrap-status');
    return { success: true, codes: finalCodes };
  } catch {
    await cacheOfflineAdminRecoveryCodes(freshCodes);
    if (!isDeviceOffline() && isAdminGoogleUser(auth.currentUser)) {
      await pushAdminAuthToCloud().catch(() => false);
    }
    invalidateCachedGet('admin:bootstrap-status');
    return { success: true, codes: freshCodes };
  }
}

export async function loginAdminRecoveryOnServer(recoveryCode: string): Promise<{
  success: boolean;
  role?: AdminRole;
  adminId?: string;
  remainingRecoveryCodes?: number;
  needsCloudSync?: boolean;
  isLocked?: boolean;
  isOfflineAuth?: boolean;
  remainingSeconds?: number;
  remainingAttempts?: number;
  error?: string;
}> {
  const cleanCode = normalizeNumericDigits(recoveryCode).trim();
  if (!cleanCode) {
    return { success: false, error: 'يرجى إدخال رمز الاسترداد.' };
  }

  const tryOfflineRecovery = async () => {
    const lock = getLockoutStatus('offline_admin_unified');
    if (lock.isLocked) {
      return {
        success: false,
        isLocked: true,
        remainingSeconds: lock.remainingSeconds,
        error: `بوابة الإدارة مقفلة مؤقتاً. يرجى الانتظار ${lock.remainingSeconds} ثانية.`
      };
    }
    if (!hasOfflineAdminRecoveryCodes() && !isDeviceOffline()) {
      if (isAdminGoogleUser(auth.currentUser)) {
        await pullAdminAuthFromCloud().catch(() => null);
      }
      if (!hasOfflineAdminRecoveryCodes()) {
        const probe = await probeCloudAdminBootstrap();
        if (probe.status === 'initialized' && !hasAnyOfflineAdminConfigured()) {
          return {
            success: false,
            needsCloudSync: true,
            error: 'تم تفعيل الإدارة مسبقاً على جهاز آخر. يرجى المزامنة بحساب جوجل الخاص بالإدارة أولاً.'
          };
        }
        if (probe.status === 'unreachable' && !hasAnyOfflineAdminConfigured()) {
          return {
            success: false,
            error: 'تعذر التحقق من حالة الأمان السحابية حالياً. تحقق من الاتصال ثم أعد المحاولة.'
          };
        }
      }
    }
    const res = await verifyAndConsumeOfflineRecoveryCode(cleanCode);
    if (!res.hasCached) {
      return {
        success: false,
        error: 'لا توجد أكواد استرداد محفوظة على هذا المتصفح. استخدم كلمة المرور.'
      };
    }
    if (!res.valid) {
      const attempt = recordFailedAttempt('offline_admin_unified', 'RECOVERY_LOCAL', true);
      return {
        success: false,
        isLocked: attempt.isLocked,
        remainingSeconds: attempt.remainingSeconds,
        remainingAttempts: attempt.remainingAttempts,
        error: attempt.isLocked
          ? 'تم تعليق الدخول مؤقتاً لتجاوز المحاولات.'
          : `رمز الاسترداد غير صحيح. متبقي (${attempt.remainingAttempts}) محاولات.`
      };
    }

    clearFailedAttempts('offline_admin_unified', 'RECOVERY_LOCAL', true);
    if (!isDeviceOffline() && isAdminGoogleUser(auth.currentUser)) {
      void pushAdminAuthToCloud().catch(() => false);
    }
    const accounts = getAdminAccounts();
    const superAdminAcc = accounts.find((a) => a.id === 'admin-super-primary') || accounts.find((a) => a.role === 'SUPER_ADMIN');
    setAdminGateToken(null);
    setOfflineAdminGateUnlocked(false);
    setOfflineVerifiedAdminSession({
      role: 'SUPER_ADMIN',
      adminId: superAdminAcc?.id || 'admin-super-primary',
      permissions: superAdminAcc?.permissions
    });
    return {
      success: true,
      role: 'SUPER_ADMIN' as AdminRole,
      adminId: superAdminAcc?.id || 'admin-super-primary',
      remainingRecoveryCodes: res.remainingCount,
      isOfflineAuth: true
    };
  };

  if (isDeviceOffline()) {
    return tryOfflineRecovery();
  }

  try {
    const resp = await fetchWithTimeout('/api/admin/recovery-login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ recoveryCode: cleanCode })
    });
    const data = await resp.json().catch(() => ({}));
    if (isOfflineOrGatewayFailure(resp, data) || resp.status === 404 || resp.status === 412) {
      return tryOfflineRecovery();
    }
    if (!resp.ok || !data?.success || !data?.token) {
      return {
        success: false,
        isLocked: Boolean(data?.isLocked),
        remainingSeconds: Number(data?.remainingSeconds || 0),
        remainingAttempts: typeof data?.remainingAttempts === 'number' ? data.remainingAttempts : undefined,
        error: data?.error || 'رمز الاسترداد غير صحيح أو منتهي الصلاحية.'
      };
    }

    const pinReq = Boolean(data?.pinRequired);
    runtimePinRequiredFlag = pinReq;
    setOfflineAdminPinRequired(pinReq);
    setAdminGateToken(null);
    setOfflineAdminGateUnlocked(false);
    setVerifiedAdminSessionFromServer({
      token: data.token,
      role: data.role as AdminRole,
      adminId: data.adminId || 'admin-super-primary',
      expiresAt: Number(data.expiresAt) || Date.now() + 8 * 60 * 60 * 1000,
      permissions: (data.permissions || []) as AdminPermission[],
      adminProfile: data.adminProfile as AdminAccount | undefined
    });
    return {
      success: true,
      role: data.role as AdminRole,
      adminId: String(data.adminId || 'admin-super-primary'),
      remainingRecoveryCodes: Number(data.remainingRecoveryCodes || 0)
    };
  } catch {
    return tryOfflineRecovery();
  }
}

export async function unlockAdminGateOnServer(password: string): Promise<{
  success: boolean;
  needsSetup?: boolean;
  isLocked?: boolean;
  isOfflineAuth?: boolean;
  remainingSeconds?: number;
  remainingAttempts?: number;
  error?: string;
}> {
  const cleanPass = password.trim();
  const tryOfflineGate = async () => {
    const lock = getLockoutStatus('offline_admin_gate');
    if (lock.isLocked) {
      return {
        success: false,
        isLocked: true,
        remainingSeconds: lock.remainingSeconds,
        error: `بوابة الإدارة مقفلة مؤقتاً. يرجى الانتظار ${lock.remainingSeconds} ثانية.`
      };
    }
    const res = await verifyAdminGateOffline(cleanPass);
    if (!res.hasCached) {
      return {
        success: false,
        error: 'الجهاز غير متصل بالإنترنت، ولم يتم حفظ بصمة دخول إدارية سابقة على هذا الجهاز. اتصل بالإنترنت أولاً.'
      };
    }
    if (!res.valid) {
      const attempt = recordFailedAttempt('offline_admin_gate', 'ADMIN_GATE_OFFLINE', true);
      return {
        success: false,
        isLocked: attempt.isLocked,
        remainingSeconds: attempt.remainingSeconds,
        remainingAttempts: attempt.remainingAttempts,
        error: attempt.isLocked
          ? 'تم استنفاد المحاولات. تم تعليق بوابة الإدارة مؤقتاً لمدة 60 ثانية.'
          : `كلمة المرور غير صحيحة. متبقي (${attempt.remainingAttempts}) محاولات.`
      };
    }
    clearFailedAttempts('offline_admin_gate', 'ADMIN_GATE_OFFLINE', true);
    setOfflineAdminGateUnlocked(true);
    return { success: true, isOfflineAuth: true };
  };

  if (isDeviceOffline()) {
    return tryOfflineGate();
  }

  try {
    const resp = await fetchWithTimeout('/api/admin/gate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ password: cleanPass })
    });
    const data = await resp.json().catch(() => ({}));
    if (isOfflineOrGatewayFailure(resp, data)) {
      return tryOfflineGate();
    }
    if (!resp.ok || !data?.success || !data?.gateToken) {
      if ((data?.needsCloudSync || data?.cloudBootstrapInitialized || data?.needsSetup) && hasAnyOfflineAdminConfigured()) {
        return tryOfflineGate();
      }
      return {
        success: false,
        needsSetup: Boolean(data?.needsSetup) && !data?.cloudBootstrapInitialized && !data?.needsCloudSync,
        isLocked: Boolean(data?.isLocked),
        remainingSeconds: Number(data?.remainingSeconds || 0),
        remainingAttempts: typeof data?.remainingAttempts === 'number' ? data.remainingAttempts : undefined,
        error: data?.error || 'كلمة المرور المبدئية غير صحيحة.'
      };
    }
    setOfflineAdminGateUnlocked(false);
    setAdminGateToken(data.gateToken);
    await cacheAdminPortalPasscodeOfflineVerifier(cleanPass);
    return { success: true };
  } catch {
    return tryOfflineGate();
  }
}

export async function createAdminSessionOnServer(payload: {
  role: 'SUPER_ADMIN' | 'ADMIN' | 'STAFF';
  pin: string;
  password?: string;
  mfaKey?: string;
}): Promise<{
  success: boolean;
  role?: AdminRole;
  isLocked?: boolean;
  isOfflineAuth?: boolean;
  remainingSeconds?: number;
  remainingAttempts?: number;
  error?: string;
}> {
  const gateToken = getAdminGateToken();
  const offlineGate = isOfflineAdminGateUnlocked();
  if (!gateToken && !offlineGate) {
    return { success: false, error: 'انتهت صلاحية بوابة التحقق الأولى. يرجى إعادة إدخال كلمة المرور الرئيسية.' };
  }
  const accounts = getAdminAccounts();
  const matchedAdmin = accounts.find((a) => a.role === payload.role && a.isActive);
  const cleanPin = normalizeNumericDigits(payload.pin).trim();

  const tryOfflineAdminSession = async () => {
    const lock = getLockoutStatus('offline_admin_session');
    if (lock.isLocked) {
      return {
        success: false,
        isLocked: true,
        remainingSeconds: lock.remainingSeconds,
        error: `تم قفل التحقق الثنائي مؤقتاً. يرجى الانتظار ${lock.remainingSeconds} ثانية.`
      };
    }
    const res = await verifyAdminPinOffline(cleanPin, payload.role);
    if (!res.hasCached) {
      return {
        success: false,
        error: 'الجهاز غير متصل بالإنترنت، ولم يتم حفظ بصمة رمز PIN سابقة على هذا الجهاز.'
      };
    }
    if (!res.valid) {
      const attempt = recordFailedAttempt('offline_admin_session', `OFFLINE_2FA_${payload.role}`, true);
      return {
        success: false,
        isLocked: attempt.isLocked,
        remainingSeconds: attempt.remainingSeconds,
        remainingAttempts: attempt.remainingAttempts,
        error: attempt.isLocked
          ? 'تم تجاوز الحد الأقصى لمحاولات رمز PIN. تم تعليق الدخول لمدة 60 ثانية.'
          : `رمز PIN الأمان غير صحيح. متبقي (${attempt.remainingAttempts}) محاولات.`
      };
    }
    clearFailedAttempts('offline_admin_session', `OFFLINE_2FA_${payload.role}`, true);
    setAdminGateToken(null);
    setOfflineAdminGateUnlocked(false);
    setOfflineVerifiedAdminSession({
      role: payload.role,
      adminId: matchedAdmin?.id || `admin-${payload.role.toLowerCase()}`
    });
    return { success: true, role: payload.role as AdminRole, isOfflineAuth: true };
  };

  if (!gateToken || isDeviceOffline()) {
    return tryOfflineAdminSession();
  }

  try {
    const resp = await fetchWithTimeout('/api/admin/session', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        role: payload.role,
        adminId: matchedAdmin?.id,
        pin: cleanPin,
        password: payload.password?.trim() || undefined,
        mfaKey: payload.mfaKey?.trim() || undefined,
        gateToken
      })
    });
    const data = await resp.json().catch(() => ({}));
    if (isOfflineOrGatewayFailure(resp, data)) {
      return tryOfflineAdminSession();
    }
    if (!resp.ok || !data?.success || !data?.token) {
      return {
        success: false,
        isLocked: Boolean(data?.isLocked),
        remainingSeconds: Number(data?.remainingSeconds || 0),
        remainingAttempts: typeof data?.remainingAttempts === 'number' ? data.remainingAttempts : undefined,
        error: data?.error || 'فشل التحقق الثنائي لإصدار الجلسة.'
      };
    }
    setAdminGateToken(null);
    setOfflineAdminGateUnlocked(false);
    setVerifiedAdminSessionFromServer({
      token: data.token,
      role: data.role as AdminRole,
      adminId: data.adminId || matchedAdmin?.id || `admin-${payload.role.toLowerCase()}`,
      expiresAt: Number(data.expiresAt) || Date.now() + 4 * 60 * 60 * 1000,
      permissions: (data.permissions || []) as AdminPermission[]
    });
    await cacheAdminPinOfflineVerifier(cleanPin, payload.role);
    return { success: true, role: data.role as AdminRole };
  } catch {
    return tryOfflineAdminSession();
  }
}

export async function verifyAdminPinOnServer(pin: string): Promise<{
  success: boolean;
  isLocked?: boolean;
  isOfflineAuth?: boolean;
  remainingSeconds?: number;
  remainingAttempts?: number;
  error?: string;
}> {
  const cleanPin = normalizeNumericDigits(pin).trim();
  const token = getAdminBearerToken();
  const activeSession = getVerifiedAdminSession();
  if (!token && !isOfflineAdminSessionActive()) {
    return { success: false, error: 'انتهت صلاحية الجلسة الإدارية. يرجى تسجيل الدخول مجدداً.' };
  }

  const tryOfflinePin = async () => {
    const lock = getLockoutStatus('offline_admin_verify_pin');
    if (lock.isLocked) {
      return {
        success: false,
        isLocked: true,
        remainingSeconds: lock.remainingSeconds,
        error: `تم تعليق التحقق مؤقتاً. يرجى الانتظار ${lock.remainingSeconds} ثانية.`
      };
    }
    const res = await verifyAdminPinOffline(cleanPin, activeSession?.role);
    if (!res.hasCached) {
      return { success: false, error: 'الجهاز غير متصل بالإنترنت ولم يتم حفظ رمز PIN محلياً بعد.' };
    }
    if (!res.valid) {
      const attempt = recordFailedAttempt('offline_admin_verify_pin', 'OFFLINE_PIN_VERIFY', true);
      return {
        success: false,
        isLocked: attempt.isLocked,
        remainingSeconds: attempt.remainingSeconds,
        remainingAttempts: attempt.remainingAttempts,
        error: attempt.isLocked
          ? 'تم استنفاد المحاولات. تم تعليق التحقق مؤقتاً لمدة 60 ثانية.'
          : `رمز PIN غير صحيح. متبقي (${attempt.remainingAttempts}) محاولات.`
      };
    }
    clearFailedAttempts('offline_admin_verify_pin', 'OFFLINE_PIN_VERIFY', true);
    return { success: true, isOfflineAuth: true };
  };

  if (!token || isOfflineAdminSessionActive() || isDeviceOffline()) {
    return tryOfflinePin();
  }

  try {
    const resp = await fetchWithTimeout('/api/admin/verify-pin', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`
      },
      body: JSON.stringify({ pin: cleanPin })
    });
    const data = await resp.json().catch(() => ({}));
    if (isOfflineOrGatewayFailure(resp, data)) {
      return tryOfflinePin();
    }
    if (!resp.ok || !data?.success) {
      return {
        success: false,
        isLocked: Boolean(data?.isLocked),
        remainingSeconds: Number(data?.remainingSeconds || 0),
        remainingAttempts: typeof data?.remainingAttempts === 'number' ? data.remainingAttempts : undefined,
        error: data?.error || 'رمز PIN غير صحيح.'
      };
    }
    await cacheAdminPinOfflineVerifier(cleanPin, activeSession?.role);
    return { success: true };
  } catch {
    return tryOfflinePin();
  }
}

export async function logoutAdminOnServer(): Promise<void> {
  const token = getAdminBearerToken();
  const gateToken = getAdminGateToken();
  setOfflineAdminGateUnlocked(false);
  clearAdminTokens();
  clearAdminSession();
  invalidateCachedGet('admin:');
  if (!token && !gateToken) return;
  try {
    await fetchWithTimeout('/api/admin/logout', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {})
      },
      body: JSON.stringify({ gateToken })
    }, 4000);
  } catch {
    // non-fatal network failure on logout
  }
}

export async function updateAdminSecurityOnServer(payload: {
  currentMasterPassword?: string;
  newMasterPassword?: string;
  newPortalPasscode?: string;
  clearPortalPasscode?: boolean;
  newSecurityPin?: string;
  newMfaKey?: string;
  requirePin?: boolean;
}): Promise<{
  success: boolean;
  pinRequired?: boolean;
  hasPinConfigured?: boolean;
  hasCustomPortalPasscode?: boolean;
  envGatePasscodeSet?: boolean;
  error?: string;
}> {
  const token = getAdminBearerToken();
  const activeSession = getVerifiedAdminSession();
  const applyOfflineSecurityUpdate = async () => {
    if (!isOfflineAdminSessionActive() || activeSession?.role !== 'SUPER_ADMIN') {
      return { success: false, error: 'تعديل إعدادات الأمان مخصص للمدير العام الأعلى فقط.' };
    }
    if (payload.clearPortalPasscode) {
      clearAdminPortalPasscodeOfflineVerifier();
    } else if (payload.newPortalPasscode?.trim()) {
      const nextPortal = payload.newPortalPasscode.trim();
      if (nextPortal.length < 4) {
        return { success: false, error: 'كلمة المرور المبدئية يجب أن لا تقل عن 4 خانات.' };
      }
      await cacheAdminPortalPasscodeOfflineVerifier(nextPortal);
    }
    if (payload.newMasterPassword?.trim()) {
      const cur = (payload.currentMasterPassword || '').trim();
      const gateVerify = await verifyAdminGateOffline(cur);
      if (gateVerify.hasCached && !gateVerify.valid) {
        return { success: false, error: 'كلمة المرور الرئيسية الحالية غير صحيحة.' };
      }
      const nextPass = payload.newMasterPassword.trim();
      if (nextPass.length < 4) {
        return { success: false, error: 'كلمة المرور الجديدة يجب أن لا تقل عن 4 خانات.' };
      }
      await cacheAdminGateOfflineVerifier(nextPass);
      await cacheAdminRolePasswordOfflineVerifier(nextPass, 'SUPER_ADMIN');
    }
    if (payload.newSecurityPin?.trim()) {
      const cleanPin = normalizeNumericDigits(payload.newSecurityPin).trim();
      if (!/^\d{4,8}$/.test(cleanPin)) {
        return { success: false, error: 'رمز PIN يجب أن يتكون من 4 إلى 8 أرقام.' };
      }
      await cacheAdminPinOfflineVerifier(cleanPin, 'SUPER_ADMIN');
      if (typeof payload.requirePin !== 'boolean') {
        runtimePinRequiredFlag = true;
        setOfflineAdminPinRequired(true);
      }
    }
    if (typeof payload.requirePin === 'boolean') {
      if (payload.requirePin && !hasOfflineAdminPinConfigured() && !payload.newSecurityPin?.trim()) {
        return { success: false, error: 'يرجى تعيين رمز PIN (4-8 أرقام) قبل تفعيل التحقق الثنائي.' };
      }
      runtimePinRequiredFlag = payload.requirePin;
      setOfflineAdminPinRequired(payload.requirePin);
    }
    if (!isDeviceOffline() && isAdminGoogleUser(auth.currentUser)) {
      await pushAdminAuthToCloud().catch(() => false);
    }
    invalidateCachedGet('admin:bootstrap-status');
    return {
      success: true,
      pinRequired: isOfflineAdminPinRequired(),
      hasPinConfigured: hasOfflineAdminPinConfigured(),
      hasCustomPortalPasscode: Boolean(payload.newPortalPasscode?.trim()) && !payload.clearPortalPasscode
    };
  };

  if (!token) {
    if (isOfflineAdminSessionActive()) {
      return applyOfflineSecurityUpdate();
    }
    return { success: false, error: 'يتطلب تعديل إعدادات الأمان جلسة إدارية نشطة.' };
  }
  try {
    const resp = await fetchWithTimeout('/api/admin/security-settings', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`
      },
      body: JSON.stringify(payload)
    });
    const data = await resp.json().catch(() => ({}));
    if (isOfflineOrGatewayFailure(resp, data)) {
      return applyOfflineSecurityUpdate();
    }
    if (!resp.ok || !data?.success) {
      return { success: false, error: data?.error || 'تعذر حفظ إعدادات الأمان على الخادم.' };
    }
    if (typeof data?.pinRequired === 'boolean') {
      runtimePinRequiredFlag = data.pinRequired;
      setOfflineAdminPinRequired(data.pinRequired);
    }
    if (typeof data?.refreshedToken === 'string' && data.refreshedToken.startsWith('TK_SRV_')) {
      setAdminBearerToken(data.refreshedToken);
      const currentSession = getVerifiedAdminSession();
      if (currentSession) {
        setVerifiedAdminSessionFromServer({
          token: data.refreshedToken,
          role: currentSession.role,
          adminId: currentSession.admin.id,
          expiresAt: Number(data?.refreshedExpiresAt) || currentSession.expiresAt,
          permissions: currentSession.permissions
        });
      }
    }
    if (payload.newMasterPassword?.trim()) {
      await cacheAdminGateOfflineVerifier(payload.newMasterPassword.trim());
      await cacheAdminRolePasswordOfflineVerifier(payload.newMasterPassword.trim(), 'SUPER_ADMIN');
    }
    if (payload.clearPortalPasscode) {
      clearAdminPortalPasscodeOfflineVerifier();
    } else if (payload.newPortalPasscode?.trim()) {
      await cacheAdminPortalPasscodeOfflineVerifier(payload.newPortalPasscode.trim());
    }
    if (payload.newSecurityPin?.trim()) {
      await cacheAdminPinOfflineVerifier(normalizeNumericDigits(payload.newSecurityPin).trim(), 'SUPER_ADMIN');
    }
    if (!isDeviceOffline() && isAdminGoogleUser(auth.currentUser)) {
      await pushAdminAuthToCloud().catch(() => false);
    }
    invalidateCachedGet('admin:bootstrap-status');
    return {
      success: true,
      pinRequired: typeof data?.pinRequired === 'boolean' ? data.pinRequired : undefined,
      hasPinConfigured: typeof data?.hasPinConfigured === 'boolean' ? data.hasPinConfigured : undefined,
      hasCustomPortalPasscode: typeof data?.hasCustomPortalPasscode === 'boolean' ? data.hasCustomPortalPasscode : undefined,
      envGatePasscodeSet: typeof data?.envGatePasscodeSet === 'boolean' ? data.envGatePasscodeSet : undefined
    };
  } catch {
    if (isOfflineAdminSessionActive()) {
      return applyOfflineSecurityUpdate();
    }
    return { success: false, error: 'تعذر الاتصال بالخادم.' };
  }
}

export async function updateAdminRoleCredsOnServer(payload: {
  role: 'SUPER_ADMIN' | 'ADMIN' | 'STAFF';
  factor: 'password' | 'pin' | 'mfaKey';
  value: string;
}): Promise<{ success: boolean; error?: string }> {
  const token = getAdminBearerToken();
  const activeSession = getVerifiedAdminSession();
  const applyOfflineRoleCredUpdate = async () => {
    if (!isOfflineAdminSessionActive() || activeSession?.role !== 'SUPER_ADMIN') {
      return { success: false, error: 'تحديث بيانات الأدوار مخصص للمدير العام الأعلى فقط.' };
    }
    const clean = payload.value.trim();
    if (payload.factor === 'pin') {
      const cleanPin = normalizeNumericDigits(clean);
      if (!/^\d{4,8}$/.test(cleanPin)) {
        return { success: false, error: 'رمز PIN يجب أن يتكون من 4 إلى 8 أرقام.' };
      }
      await cacheAdminPinOfflineVerifier(cleanPin, payload.role);
    } else if (payload.factor === 'password') {
      if (clean.length < 4) {
        return { success: false, error: 'كلمة المرور يجب أن لا تقل عن 4 خانات.' };
      }
      await cacheAdminRolePasswordOfflineVerifier(clean, payload.role);
      if (payload.role === 'SUPER_ADMIN') {
        await cacheAdminGateOfflineVerifier(clean);
      }
    }
    if (!isDeviceOffline() && isAdminGoogleUser(auth.currentUser)) {
      await pushAdminAuthToCloud().catch(() => false);
    }
    invalidateCachedGet('admin:bootstrap-status');
    return { success: true };
  };

  if (!token) {
    if (isOfflineAdminSessionActive()) {
      return applyOfflineRoleCredUpdate();
    }
    return { success: false, error: 'يتطلب تعديل بيانات الأدوار جلسة إدارية نشطة.' };
  }
  try {
    const resp = await fetchWithTimeout('/api/admin/role-credentials', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`
      },
      body: JSON.stringify(payload)
    });
    const data = await resp.json().catch(() => ({}));
    if (isOfflineOrGatewayFailure(resp, data)) {
      return applyOfflineRoleCredUpdate();
    }
    if (!resp.ok || !data?.success) {
      return { success: false, error: data?.error || 'تعذر تحديث عامل التحقق على الخادم.' };
    }
    if (payload.factor === 'pin') {
      await cacheAdminPinOfflineVerifier(normalizeNumericDigits(payload.value).trim(), payload.role);
    } else if (payload.factor === 'password') {
      await cacheAdminRolePasswordOfflineVerifier(payload.value.trim(), payload.role);
    }
    if (!isDeviceOffline() && isAdminGoogleUser(auth.currentUser)) {
      await pushAdminAuthToCloud().catch(() => false);
    }
    return { success: true };
  } catch {
    if (isOfflineAdminSessionActive()) {
      return applyOfflineRoleCredUpdate();
    }
    return { success: false, error: 'تعذر الاتصال بالخادم.' };
  }
}

export interface ServerSecurityPolicy {
  maxLoginAttempts: number;
  lockoutDurationSeconds: number;
  adminSessionHours: number;
  workshopSessionHours: number;
  inactivityTimeoutMinutes: number;
  minPasswordLength: number;
  requireStrongPasswords: boolean;
  enforcePreGateLock: boolean;
}

export interface ServerSecurityEvent {
  id: string;
  timestamp: string;
  type: string;
  identifier: string;
  ip: string;
  details: string;
}

export interface ServerSecurityOverview {
  policy: ServerSecurityPolicy;
  controls: {
    preGateEnabled: boolean;
    hasCustomPortalPasscode: boolean;
    scryptHashingActive: boolean;
    pinRequired: boolean;
    hasPinConfigured: boolean;
    hasMfaKeyConfigured: boolean;
    rateLimiterActive: boolean;
    rbacSeparationActive: boolean;
    auditTrailActive: boolean;
    secretsUpdatedAt: string | null;
    minAllowedIat: number | null;
  };
  metrics: {
    activeLockoutsCount: number;
    activeLockouts: Array<{ scope: string; remainingSeconds: number }>;
    revokedTokensCount: number;
    activeAdminAccountsCount: number;
    totalAdminAccountsCount: number;
    customPasswordAdminsCount: number;
    securityEventsCount: number;
    auditLogsCount: number;
  };
  activeSession: {
    role: AdminRole;
    adminId: string;
    issuedAt: number | null;
    expiresAt: number | null;
  };
  recentSecurityEvents: ServerSecurityEvent[];
}

export async function fetchAdminSecurityOverview(): Promise<{
  success: boolean;
  data?: ServerSecurityOverview;
  error?: string;
}> {
  const token = getAdminBearerToken();
  if (!token) return { success: false, error: 'جلسة الخادم غير نشطة.' };
  try {
    const resp = await fetchWithTimeout('/api/admin/security-overview', {
      headers: { Authorization: `Bearer ${token}` }
    });
    const data = await resp.json().catch(() => ({}));
    if (!resp.ok || !data?.success) {
      return { success: false, error: data?.error || 'تعذر جلب حالة الأمان من الخادم.' };
    }
    return {
      success: true,
      data: {
        policy: data.policy,
        controls: data.controls,
        metrics: data.metrics,
        activeSession: data.activeSession,
        recentSecurityEvents: Array.isArray(data.recentSecurityEvents) ? data.recentSecurityEvents : []
      }
    };
  } catch {
    return { success: false, error: 'تعذر الاتصال بالخادم.' };
  }
}

export async function updateAdminSecurityPolicyOnServer(
  patch: Partial<ServerSecurityPolicy>
): Promise<{ success: boolean; policy?: ServerSecurityPolicy; error?: string }> {
  const token = getAdminBearerToken();
  if (!token) return { success: false, error: 'جلسة الخادم غير نشطة.' };
  try {
    const resp = await fetchWithTimeout('/api/admin/security-policy', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`
      },
      body: JSON.stringify(patch)
    });
    const data = await resp.json().catch(() => ({}));
    if (!resp.ok || !data?.success) {
      return { success: false, error: data?.error || 'تعذر تحديث سياسة الأمان.' };
    }
    return { success: true, policy: data.policy };
  } catch {
    return { success: false, error: 'تعذر الاتصال بالخادم.' };
  }
}

export async function clearServerLockoutsOnServer(): Promise<{
  success: boolean;
  clearedLockouts?: number;
  error?: string;
}> {
  const token = getAdminBearerToken();
  if (!token) return { success: false, error: 'جلسة الخادم غير نشطة.' };
  try {
    const resp = await fetchWithTimeout('/api/admin/clear-lockouts', {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` }
    });
    const data = await resp.json().catch(() => ({}));
    if (!resp.ok || !data?.success) {
      return { success: false, error: data?.error || 'تعذر تحرير أقفال الخادم.' };
    }
    return { success: true, clearedLockouts: Number(data.clearedLockouts || 0) };
  } catch {
    return { success: false, error: 'تعذر الاتصال بالخادم.' };
  }
}

export async function revokeAllAdminSessionsOnServer(): Promise<{
  success: boolean;
  expiresAt?: number;
  error?: string;
}> {
  const token = getAdminBearerToken();
  if (!token) return { success: false, error: 'جلسة الخادم غير نشطة.' };
  try {
    const resp = await fetchWithTimeout('/api/admin/revoke-all-sessions', {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` }
    });
    const data = await resp.json().catch(() => ({}));
    if (!resp.ok || !data?.success || !data?.token) {
      return { success: false, error: data?.error || 'تعذر إنهاء الجلسات النشطة.' };
    }
    setAdminBearerToken(data.token);
    return { success: true, expiresAt: data.expiresAt };
  } catch {
    return { success: false, error: 'تعذر الاتصال بالخادم.' };
  }
}

export async function fetchSecuritySnapshotFromServer(): Promise<{
  success: boolean;
  snapshot?: Record<string, unknown>;
  error?: string;
}> {
  const token = getAdminBearerToken();
  if (!token) return { success: false, error: 'جلسة الخادم غير نشطة.' };
  try {
    const resp = await fetchWithTimeout('/api/admin/security-snapshot', {
      headers: { Authorization: `Bearer ${token}` }
    });
    const data = await resp.json().catch(() => ({}));
    if (!resp.ok || !data?.success || !data?.snapshot) {
      return { success: false, error: data?.error || 'تعذر تصدير تقرير الأمان.' };
    }
    return { success: true, snapshot: data.snapshot };
  } catch {
    return { success: false, error: 'تعذر الاتصال بالخادم.' };
  }
}

export async function fetchAdminAccountsFromServer(): Promise<AdminAccount[] | null> {
  const token = getAdminBearerToken();
  if (!token) return null;
  return coalescedCachedGet(
    `admin:accounts:${token.slice(-12)}`,
    async () => {
      try {
        const resp = await fetchWithTimeout('/api/admin/accounts', {
          headers: { Authorization: `Bearer ${token}` }
        });
        const data = await resp.json().catch(() => ({}));
        if (!resp.ok || !data?.success || !Array.isArray(data.accounts)) return null;
        return syncAdminAccountsFromServer(data.accounts as AdminAccount[]);
      } catch {
        return null;
      }
    },
    10_000
  );
}

export async function createAdminAccountOnServer(payload: {
  name: string;
  username: string;
  role: AdminRole;
  email: string;
  phone?: string;
  password?: string;
  permissions: AdminPermission[];
  isActive?: boolean;
}): Promise<{ success: boolean; account?: AdminAccount; error?: string; isNetworkError?: boolean }> {
  const token = getAdminBearerToken();
  const applyLocalCreate = async () => {
    try {
      const cleanSubPass = payload.password ? normalizeNumericDigits(payload.password.trim()) : '';
      if (cleanSubPass.length < 6) {
        return { success: false, error: 'يجب تعيين كلمة مرور مستقلة للحساب الإداري الجديد (6 خانات فأكثر).' };
      }
      const created = createAdminAccount({
        name: payload.name,
        username: payload.username,
        role: payload.role,
        email: payload.email,
        phone: payload.phone,
        permissions: payload.permissions,
        isActive: payload.isActive ?? true
      });
      cacheAdminUsernameMap(created.id, created.role, [created.username, created.email]);
      await cacheAdminAccountPasswordOfflineVerifier(cleanSubPass, created.id);
      if (!isDeviceOffline() && isAdminGoogleUser(auth.currentUser)) {
        await pushAdminAuthToCloud().catch(() => false);
      }
      return { success: true, account: created };
    } catch (err: any) {
      return { success: false, error: err?.message || 'تعذر إنشاء الحساب الإداري محلياً.' };
    }
  };

  if (!token) {
    if (isOfflineAdminSessionActive()) {
      return applyLocalCreate();
    }
    return { success: false, error: 'يتطلب إنشاء حساب إداري جلسة إدارية نشطة.', isNetworkError: false };
  }
  try {
    const resp = await fetchWithTimeout('/api/admin/accounts', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`
      },
      body: JSON.stringify(payload)
    });
    const data = await resp.json().catch(() => ({}));
    if (isOfflineOrGatewayFailure(resp, data)) {
      return applyLocalCreate();
    }
    if (!resp.ok || !data?.success || !data?.account) {
      return { success: false, error: data?.error || 'تعذر إنشاء الحساب الإداري على الخادم.', isNetworkError: false };
    }
    const created = data.account as AdminAccount;
    cacheAdminUsernameMap(created.id, created.role, [created.username, created.email]);
    if (payload.password?.trim()) {
      await cacheAdminAccountPasswordOfflineVerifier(payload.password.trim(), created.id);
    }
    if (isAdminGoogleUser(auth.currentUser)) {
      await pushAdminAuthToCloud().catch(() => false);
    }
    invalidateCachedGet('admin:accounts:');
    await fetchAdminAccountsFromServer();
    return { success: true, account: created };
  } catch {
    if (isOfflineAdminSessionActive()) {
      return applyLocalCreate();
    }
    return { success: false, error: 'تعذر الاتصال بالخادم.', isNetworkError: true };
  }
}

export async function updateAdminAccountOnServer(
  accountId: string,
  updates: Partial<AdminAccount> & { password?: string; clearCustomPassword?: boolean }
): Promise<{ success: boolean; account?: AdminAccount; error?: string; isNetworkError?: boolean }> {
  const token = getAdminBearerToken();
  const applyLocalUpdate = async () => {
    try {
      const updatedList = updateAdminAccount(accountId, updates);
      const updatedAcc = updatedList.find((a) => a.id === accountId);
      if (updatedAcc) {
        cacheAdminUsernameMap(updatedAcc.id, updatedAcc.role, [updatedAcc.username, updatedAcc.email]);
      }
      if (updates.clearCustomPassword) {
        clearAdminAccountPasswordOfflineVerifier(accountId);
      } else if (updates.password?.trim()) {
        const cleanPass = normalizeNumericDigits(updates.password.trim());
        if (cleanPass.length < 6) {
          return { success: false, error: 'كلمة المرور يجب أن لا تقل عن 6 خانات.' };
        }
        await cacheAdminAccountPasswordOfflineVerifier(cleanPass, accountId);
      }
      if (!isDeviceOffline() && isAdminGoogleUser(auth.currentUser)) {
        await pushAdminAuthToCloud().catch(() => false);
      }
      return { success: true, account: updatedAcc };
    } catch (err: any) {
      return { success: false, error: err?.message || 'تعذر تحديث الحساب الإداري محلياً.' };
    }
  };

  if (!token) {
    if (isOfflineAdminSessionActive()) {
      return applyLocalUpdate();
    }
    return { success: false, error: 'يتطلب تعديل الحساب الإداري جلسة إدارية نشطة.', isNetworkError: false };
  }
  try {
    const resp = await fetchWithTimeout(`/api/admin/accounts/${encodeURIComponent(accountId)}`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`
      },
      body: JSON.stringify(updates)
    });
    const data = await resp.json().catch(() => ({}));
    if (isOfflineOrGatewayFailure(resp, data)) {
      return applyLocalUpdate();
    }
    if (!resp.ok || !data?.success || !data?.account) {
      return { success: false, error: data?.error || 'تعذر تحديث الحساب الإداري على الخادم.', isNetworkError: false };
    }
    const updatedAcc = data.account as AdminAccount;
    cacheAdminUsernameMap(updatedAcc.id, updatedAcc.role, [updatedAcc.username, updatedAcc.email]);
    if (updates.clearCustomPassword) {
      clearAdminAccountPasswordOfflineVerifier(updatedAcc.id);
    } else if (updates.password?.trim()) {
      await cacheAdminAccountPasswordOfflineVerifier(updates.password.trim(), updatedAcc.id);
    }
    if (isAdminGoogleUser(auth.currentUser)) {
      await pushAdminAuthToCloud().catch(() => false);
    }
    invalidateCachedGet('admin:accounts:');
    await fetchAdminAccountsFromServer();
    return { success: true, account: updatedAcc };
  } catch {
    if (isOfflineAdminSessionActive()) {
      return applyLocalUpdate();
    }
    return { success: false, error: 'تعذر الاتصال بالخادم.', isNetworkError: true };
  }
}

export async function deleteAdminAccountOnServer(accountId: string): Promise<{ success: boolean; error?: string; isNetworkError?: boolean }> {
  const token = getAdminBearerToken();
  const applyLocalDelete = async () => {
    try {
      deleteAdminAccount(accountId);
      removeAdminAccountFromOfflineVault(accountId);
      if (!isDeviceOffline() && isAdminGoogleUser(auth.currentUser)) {
        await pushAdminAuthToCloud().catch(() => false);
      }
      return { success: true };
    } catch (err: any) {
      return { success: false, error: err?.message || 'تعذر حذف الحساب الإداري.' };
    }
  };

  if (!token) {
    if (isOfflineAdminSessionActive()) {
      return applyLocalDelete();
    }
    return { success: false, error: 'يتطلب حذف الحساب الإداري جلسة إدارية نشطة.', isNetworkError: false };
  }
  try {
    const resp = await fetchWithTimeout(`/api/admin/accounts/${encodeURIComponent(accountId)}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${token}` }
    });
    const data = await resp.json().catch(() => ({}));
    if (isOfflineOrGatewayFailure(resp, data)) {
      return applyLocalDelete();
    }
    if (!resp.ok || !data?.success) {
      return { success: false, error: data?.error || 'تعذر حذف الحساب الإداري.', isNetworkError: false };
    }
    removeAdminAccountFromOfflineVault(accountId);
    if (!isDeviceOffline() && isAdminGoogleUser(auth.currentUser)) {
      await pushAdminAuthToCloud().catch(() => false);
    }
    invalidateCachedGet('admin:accounts:');
    await fetchAdminAccountsFromServer();
    return { success: true };
  } catch {
    if (isOfflineAdminSessionActive()) {
      return applyLocalDelete();
    }
    return { success: false, error: 'تعذر الاتصال بالخادم.', isNetworkError: true };
  }
}

export async function simulateWorkshopOnServer(
  shopId: string,
  options?: { reason?: string; mode?: 'readonly' | 'authorized_support' }
): Promise<{
  success: boolean;
  token?: string;
  mode?: 'readonly' | 'authorized_support';
  reason?: string;
  impersonatorName?: string;
  impersonatorRole?: AdminRole;
  error?: string;
}> {
  const token = getAdminBearerToken();
  if (!token) return { success: false, error: 'جلسة الإدارة غير نشطة.' };
  try {
    const resp = await fetchWithTimeout('/api/admin/simulate-workshop', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`
      },
      body: JSON.stringify({
        shopId,
        reason: options?.reason?.trim() || 'معاينة دعم فني وتشغيلي من لوحة الإدارة',
        mode: options?.mode || 'readonly'
      })
    }, 6000);
    const data = await resp.json().catch(() => ({}));
    if (!resp.ok || !data?.success || !data?.token) {
      return { success: false, error: data?.error || 'تعذر بدء وضع المحاكاة.' };
    }
    setWorkshopBearerToken(data.token);
    return {
      success: true,
      token: data.token,
      mode: data.mode === 'authorized_support' ? 'authorized_support' : 'readonly',
      reason: typeof data.reason === 'string' ? data.reason : options?.reason,
      impersonatorName: typeof data.impersonatorName === 'string' ? data.impersonatorName : undefined,
      impersonatorRole: data.impersonatorRole as AdminRole | undefined
    };
  } catch {
    return { success: false, error: 'تعذر الاتصال بالخادم.' };
  }
}

export async function endWorkshopSimulationOnServer(payload?: {
  shopId?: string;
  shopName?: string;
}): Promise<void> {
  const adminToken = getAdminBearerToken();
  const workshopToken = getWorkshopBearerToken();
  clearWorkshopToken();
  if (!adminToken) return;
  try {
    await fetchWithTimeout('/api/admin/simulate-workshop/end', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${adminToken}`
      },
      body: JSON.stringify({
        shopId: payload?.shopId,
        shopName: payload?.shopName,
        simulationToken: workshopToken || undefined
      })
    }, 4000);
  } catch {
    // non-fatal on exit
  }
}

export interface WorkshopBootstrapStatus {
  needsOwnerSetup: boolean;
  registrationDisabled: boolean;
  demoWorkshop?: {
    id: string;
    name: string;
    username: string;
    phone: string;
    isActive: boolean;
    hasPasswordConfigured: boolean;
    envPasswordSet: boolean;
  };
  stressWorkshop?: {
    id: string;
    name: string;
    username: string;
    phone: string;
    isActive: boolean;
  };
}

const DEFAULT_OFFLINE_STRESS_USER: User = {
  id: 'usr-stress-tailor',
  name: STRESS_TEST_SHOP.ownerName || 'سلمان بن فهد العتيبي (اختبار القدرة)',
  email: 'stress@tailor.sa',
  role: 'owner',
  phone: STRESS_TEST_SHOP.phone,
  avatar: '',
  shopId: STRESS_WORKSHOP_ID,
  shopName: STRESS_TEST_SHOP.name
};

const DEFAULT_OFFLINE_DEMO_USER: User = {
  id: 'demo-user-alwessam',
  name: 'فهد بن عبد العزيز السديري',
  email: 'alwessam@tailor.sa',
  role: 'owner',
  phone: '0554123890',
  avatar: '',
  shopId: 'shop-demo-1',
  shopName: 'مشغل الوسام الملكي للخياطة الرجالية'
};

const DEFAULT_OFFLINE_DEMO_SHOP: TailorShop = {
  id: 'shop-demo-1',
  name: 'مشغل الوسام الملكي للخياطة الرجالية',
  ownerName: 'فهد بن عبد العزيز السديري',
  username: 'alwessam',
  tagline: 'فخامة الثوب السعودي وأرقى الأقمشة الإنجليزية واليابانية',
  commercialReg: '1010482910',
  taxNumber: '300192837400003',
  city: 'الرياض',
  address: 'حي العليا - طريق الملك فهد - مجمع الرداء التجاري',
  phone: '0554123890',
  whatsapp: '0554123890',
  workshopType: 'thobe',
  businessType: 'thobe',
  planId: 'enterprise',
  planName: 'باقة الفروع والمصانع',
  planDurationDays: 365,
  subscriptionPeriod: 'yearly',
  subscriptionStartDate: new Date().toISOString().slice(0, 10),
  subscriptionEndDate: new Date(Date.now() + 365 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10),
  isTrial: false,
  autoRenew: true,
  isActive: true,
  featuresEnabled: {
    fabricCalculator: true,
    tailorGuide: true,
    thobeCustomizer: true,
    whatsappAlerts: true,
    dataExport: true,
    staffManagement: true
  },
  availableProductTypes: { thobe: true, yalak: true, shirt: true, pants: true, suit: true }
};

function buildOfflineWorkshopBootstrapFallback(): WorkshopBootstrapStatus {
  const cached = readOfflineDemoState();
  const cachedStress = getCachedWorkshopShopSnapshot(STRESS_WORKSHOP_ID);
  return {
    needsOwnerSetup: false,
    registrationDisabled: true,
    demoWorkshop: {
      id: cached?.shop?.id || 'shop-demo-1',
      name: cached?.name || cached?.shop?.name || DEFAULT_OFFLINE_DEMO_SHOP.name,
      username: cached?.username || 'alwessam',
      phone: cached?.phone || cached?.shop?.phone || '0554123890',
      isActive: cached?.isActive !== false && cached?.shop?.isActive !== false,
      hasPasswordConfigured: Boolean(cached?.hasPasswordConfigured),
      envPasswordSet: false
    },
    stressWorkshop: {
      id: STRESS_WORKSHOP_ID,
      name: cachedStress?.name || STRESS_TEST_SHOP.name,
      username: STRESS_WORKSHOP_USERNAME,
      phone: cachedStress?.phone || STRESS_TEST_SHOP.phone,
      isActive: cachedStress?.isActive !== false
    }
  };
}

export async function fetchWorkshopBootstrapStatus(): Promise<WorkshopBootstrapStatus> {
  if (isDeviceOffline()) {
    return buildOfflineWorkshopBootstrapFallback();
  }
  try {
    const resp = await fetchWithTimeout('/api/workshops/bootstrap-status', undefined, 3000);
    const data = await resp.json().catch(() => ({}));
    if (isOfflineOrGatewayFailure(resp, data) || !resp.ok || !data || typeof data !== 'object') {
      return buildOfflineWorkshopBootstrapFallback();
    }
    const demoWorkshop = data.demoWorkshop
      ? {
          id: String(data.demoWorkshop.id || 'shop-demo-1'),
          name: String(data.demoWorkshop.name || DEFAULT_OFFLINE_DEMO_SHOP.name),
          username: String(data.demoWorkshop.username || 'alwessam'),
          phone: String(data.demoWorkshop.phone || '0554123890'),
          isActive: data.demoWorkshop.isActive !== false,
          hasPasswordConfigured: Boolean(data.demoWorkshop.hasPasswordConfigured),
          envPasswordSet: Boolean(data.demoWorkshop.envPasswordSet)
        }
      : undefined;
    const stressWorkshop = data.stressWorkshop
      ? {
          id: String(data.stressWorkshop.id || STRESS_WORKSHOP_ID),
          name: String(data.stressWorkshop.name || STRESS_TEST_SHOP.name),
          username: String(data.stressWorkshop.username || STRESS_WORKSHOP_USERNAME),
          phone: String(data.stressWorkshop.phone || STRESS_TEST_SHOP.phone),
          isActive: data.stressWorkshop.isActive !== false
        }
      : buildOfflineWorkshopBootstrapFallback().stressWorkshop;
    if (demoWorkshop) {
      saveOfflineDemoState({
        name: demoWorkshop.name,
        username: demoWorkshop.username,
        phone: demoWorkshop.phone,
        isActive: demoWorkshop.isActive,
        hasPasswordConfigured: demoWorkshop.hasPasswordConfigured
      });
    }
    return {
      needsOwnerSetup: Boolean(data.needsOwnerSetup),
      registrationDisabled: data.registrationDisabled !== false,
      demoWorkshop,
      stressWorkshop
    };
  } catch {
    return buildOfflineWorkshopBootstrapFallback();
  }
}

export async function loginDemoWorkshopOnServer(): Promise<{
  success: boolean;
  user?: User;
  shop?: TailorShop;
  isOfflineAuth?: boolean;
  error?: string;
}> {
  const tryOfflineDemoLogin = () => {
    const cachedDemo = readOfflineDemoState();
    const cachedShop = cachedDemo?.shop || getCachedWorkshopShopSnapshot('shop-demo-1') || DEFAULT_OFFLINE_DEMO_SHOP;
    const demoUser = cachedDemo?.user || DEFAULT_OFFLINE_DEMO_USER;
    const regDemoAcc = getRegisteredAccounts().find(
      (a) => a.id === demoUser.id || a.username?.toLowerCase() === 'alwessam'
    );
    if (
      cachedDemo?.isActive === false ||
      cachedShop.isActive === false ||
      (cachedShop as { status?: string }).status === 'suspended' ||
      regDemoAcc?.isActive === false
    ) {
      return {
        success: false,
        error: 'المشغل التجريبي معطل حالياً من إدارة المنصة.'
      };
    }

    clearWorkshopToken();
    setCurrentUser(demoUser);
    saveShopProfile(cachedShop);
    return {
      success: true,
      user: demoUser,
      shop: cachedShop,
      isOfflineAuth: true
    };
  };

  if (isDeviceOffline()) {
    return tryOfflineDemoLogin();
  }

  try {
    const resp = await fetchWithTimeout('/api/workshops/demo-login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' }
    });
    const data = await resp.json().catch(() => ({}));
    if (isOfflineOrGatewayFailure(resp, data)) {
      return tryOfflineDemoLogin();
    }
    if (!resp.ok || !data?.success || !data?.user || !data?.token) {
      return {
        success: false,
        error: data?.error || 'تعذر فتح المشغل التجريبي حالياً.'
      };
    }

    setWorkshopBearerToken(data.token);
    const userObj = data.user as User;
    const shopObj = data.shop as TailorShop | undefined;
    setCurrentUser(userObj);
    if (shopObj) {
      saveShopProfile(shopObj);
      cacheWorkshopShopSnapshot(shopObj);
    }
    saveOfflineDemoState({
      user: userObj,
      ...(shopObj ? { shop: shopObj } : {}),
      isActive: true
    });
    return {
      success: true,
      user: userObj,
      shop: shopObj
    };
  } catch {
    return tryOfflineDemoLogin();
  }
}

export async function loginStressWorkshopOnServer(): Promise<{
  success: boolean;
  user?: User;
  shop?: TailorShop;
  isOfflineAuth?: boolean;
  error?: string;
}> {
  const { ensureStressWorkshopSeededOnce } = await import('./stressWorkshopSeed');
  ensureStressWorkshopSeededOnce();

  const tryOfflineStressLogin = () => {
    const cachedShop = getCachedWorkshopShopSnapshot(STRESS_WORKSHOP_ID) || STRESS_TEST_SHOP;
    const regStressAcc = getRegisteredAccounts().find(
      (a) => a.id === DEFAULT_OFFLINE_STRESS_USER.id || a.username?.toLowerCase() === STRESS_WORKSHOP_USERNAME
    );
    if (
      cachedShop.isActive === false ||
      (cachedShop as { status?: string }).status === 'suspended' ||
      regStressAcc?.isActive === false
    ) {
      return {
        success: false,
        error: 'مشغل اختبار الضغط معطل حالياً من إدارة المنصة.'
      };
    }

    clearWorkshopToken();
    setCurrentUser(DEFAULT_OFFLINE_STRESS_USER);
    saveShopProfile(cachedShop);
    return {
      success: true,
      user: DEFAULT_OFFLINE_STRESS_USER,
      shop: cachedShop,
      isOfflineAuth: true
    };
  };

  if (isDeviceOffline()) {
    return tryOfflineStressLogin();
  }

  try {
    const resp = await fetchWithTimeout('/api/workshops/stress-login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' }
    });
    const data = await resp.json().catch(() => ({}));
    if (isOfflineOrGatewayFailure(resp, data)) {
      return tryOfflineStressLogin();
    }
    if (!resp.ok || !data?.success || !data?.user || !data?.token) {
      return {
        success: false,
        error: data?.error || 'تعذر فتح مشغل اختبار الضغط حالياً.'
      };
    }

    setWorkshopBearerToken(data.token);
    const userObj = data.user as User;
    const shopObj = (data.shop as TailorShop | undefined) || STRESS_TEST_SHOP;
    setCurrentUser(userObj);
    saveShopProfile(shopObj);
    cacheWorkshopShopSnapshot(shopObj);
    return {
      success: true,
      user: userObj,
      shop: shopObj
    };
  } catch {
    return tryOfflineStressLogin();
  }
}

export async function claimDemoWorkshopPasswordOnServer(
  password: string
): Promise<{
  success: boolean;
  user?: User;
  shop?: TailorShop;
  error?: string;
}> {
  const cleanPass = password.trim();
  if (cleanPass.length < 4) {
    return { success: false, error: 'كلمة المرور يجب أن لا تقل عن 4 خانات.' };
  }

  const applyOfflineDemoClaim = async () => {
    const cachedDemo = readOfflineDemoState();
    if (cachedDemo?.hasPasswordConfigured) {
      return { success: false, error: 'تم تعيين كلمة مرور المشغل التجريبي مسبقاً.' };
    }
    const demoUser = cachedDemo?.user || DEFAULT_OFFLINE_DEMO_USER;
    const demoShop = cachedDemo?.shop || DEFAULT_OFFLINE_DEMO_SHOP;
    clearWorkshopToken();
    setCurrentUser(demoUser);
    saveShopProfile(demoShop);
    cacheWorkshopShopSnapshot(demoShop);
    await cacheWorkshopOfflineVerifier(demoUser, cleanPass, 'alwessam');
    saveOfflineDemoState({
      user: demoUser,
      shop: demoShop,
      hasPasswordConfigured: true,
      isActive: true
    });
    return {
      success: true,
      user: demoUser,
      shop: demoShop
    };
  };

  if (isDeviceOffline()) {
    return applyOfflineDemoClaim();
  }

  try {
    const resp = await fetchWithTimeout('/api/workshops/demo-claim-password', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ password: cleanPass })
    });
    const data = await resp.json().catch(() => ({}));
    if (isOfflineOrGatewayFailure(resp, data)) {
      return applyOfflineDemoClaim();
    }
    if (!resp.ok || !data?.success || !data?.user || !data?.token) {
      return {
        success: false,
        error: data?.error || 'تعذر حفظ كلمة مرور المشغل التجريبي.'
      };
    }

    setWorkshopBearerToken(data.token);
    const userObj = data.user as User;
    const shopObj = data.shop as TailorShop | undefined;
    setCurrentUser(userObj);
    const demoUsername = typeof data.user?.username === 'string' ? data.user.username : 'alwessam';
    await cacheWorkshopOfflineVerifier(userObj, cleanPass, demoUsername);
    if (shopObj) {
      saveShopProfile(shopObj);
      cacheWorkshopShopSnapshot(shopObj);
    }
    saveOfflineDemoState({
      user: userObj,
      ...(shopObj ? { shop: shopObj } : {}),
      hasPasswordConfigured: true,
      isActive: true
    });
    return {
      success: true,
      user: userObj,
      shop: shopObj
    };
  } catch {
    return applyOfflineDemoClaim();
  }
}

export async function loginWorkshopOnServer(
  identifier: string,
  password: string,
  options?: { pin?: string; isPinLogin?: boolean }
): Promise<{
  success: boolean;
  user?: User;
  shop?: TailorShop;
  isLocked?: boolean;
  isSuspended?: boolean;
  isOfflineAuth?: boolean;
  needsDemoSetup?: boolean;
  remainingSeconds?: number;
  error?: string;
}> {
  const cleanId = identifier.trim().replace(/^@+/, '');
  const cleanPin = options?.pin ? normalizeNumericDigits(options.pin).trim() : '';
  const cleanPass = password.trim();
  const effectiveSecret = options?.isPinLogin
    ? (cleanPin || normalizeNumericDigits(cleanPass))
    : cleanPass;
  const normId = normalizeAuthIdentifier(cleanId);
  const offlineScope = `offline_wks_${normId || 'anon'}`;

  const tryOfflineWorkshopLogin = async () => {
    const lock = getLockoutStatus(offlineScope);
    if (lock.isLocked) {
      return {
        success: false,
        isLocked: true,
        remainingSeconds: lock.remainingSeconds,
        error: `تم تعليق المحاولات مؤقتاً للأمان. يرجى الانتظار ${lock.remainingSeconds} ثانية.`
      };
    }

    const res = await verifyWorkshopOfflineCredentials(cleanId, effectiveSecret, getRegisteredAccounts());
    if (res.isInactive) {
      return {
        success: false,
        isSuspended: true,
        error: 'هذا الحساب موقوف مؤقتاً، يرجى مراجعة مدير المشغل.'
      };
    }
    if (res.isSuspended) {
      return {
        success: false,
        isSuspended: true,
        error: 'حسابك متوقف. يرجى التواصل مع الإدارة لمزيد من المعلومات.'
      };
    }
    if (!res.found) {
      return {
        success: false,
        error: isDeviceOffline()
          ? 'الجهاز غير متصل بالإنترنت، ولم يتم حفظ بيانات دخول سابقة لهذا الحساب على هذا الجهاز. اتصل بالإنترنت لتسجيل الدخول أول مرة.'
          : 'لا يوجد حساب مشغل محفوظ محلياً بهذه البيانات على هذا المتصفح. استخدم «دخول تجريبي» أو أنشئ حساب المشغل من «إدارة المنصة» أولاً.'
      };
    }
    if (!res.valid || !res.user) {
      const attempt = recordFailedAttempt(offlineScope, normId, false);
      return {
        success: false,
        isLocked: attempt.isLocked,
        remainingSeconds: attempt.remainingSeconds,
        error: attempt.isLocked
          ? 'تم تعليق الدخول مؤقتاً لتجاوز المحاولات المسموحة.'
          : `بيانات الدخول غير صحيحة. متبقي (${attempt.remainingAttempts}) محاولات.`
      };
    }

    clearFailedAttempts(offlineScope, normId, false);
    clearWorkshopToken();
    setCurrentUser(res.user);
    const resolvedShop = res.shop || getCachedWorkshopShopSnapshot(res.user.shopId) || undefined;
    if (resolvedShop) {
      saveShopProfile(resolvedShop);
    }
    return { success: true, user: res.user, shop: resolvedShop, isOfflineAuth: true };
  };

  if (isDeviceOffline()) {
    return tryOfflineWorkshopLogin();
  }

  try {
    const resp = await fetchWithTimeout('/api/workshops/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(
        options?.isPinLogin
          ? { identifier: normId || cleanId, pin: effectiveSecret }
          : { identifier: normId || cleanId, password: cleanPass, ...(cleanPin ? { pin: cleanPin } : {}) }
      )
    });
    const data = await resp.json().catch(() => ({}));
    if (isOfflineOrGatewayFailure(resp, data)) {
      return tryOfflineWorkshopLogin();
    }
    if (!resp.ok || !data?.success || !data?.user || !data?.token) {
      return {
        success: false,
        isLocked: Boolean(data?.isLocked),
        isSuspended: resp.status === 403,
        needsDemoSetup: Boolean(data?.needsDemoSetup),
        remainingSeconds: Number(data?.remainingSeconds || 0),
        error: data?.error || 'بيانات الدخول غير صحيحة.'
      };
    }
    setWorkshopBearerToken(data.token);
    const userObj = data.user as User;
    const shopObj = data.shop as TailorShop | undefined;
    setCurrentUser(userObj);
    const normalizedSecret = normalizeNumericDigits(effectiveSecret);
    if (options?.isPinLogin || (userObj.hasPin && /^\d{4,6}$/.test(normalizedSecret))) {
      await cacheWorkshopOfflinePinVerifier(userObj, normalizedSecret, cleanId);
    } else if (cleanPass) {
      await cacheWorkshopOfflineVerifier(userObj, cleanPass, cleanId);
    }
    if (shopObj) {
      saveShopProfile(shopObj);
      cacheWorkshopShopSnapshot(shopObj);
    }
    return { success: true, user: userObj, shop: shopObj };
  } catch {
    return tryOfflineWorkshopLogin();
  }
}

export async function logoutWorkshopOnServer(): Promise<void> {
  const token = getWorkshopBearerToken();
  clearWorkshopToken();
  invalidateCachedGet('workshop:');
  if (!token) return;
  try {
    await fetchWithTimeout('/api/workshops/logout', {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` }
    }, 4000);
  } catch {
    // non-fatal
  }
}

export async function fetchWorkshopUsersFromServer(workshopId: string): Promise<RegisteredAccount[] | null> {
  const token = getPreferredAuthHeader();
  if (!token) return null;
  return coalescedCachedGet(
    `workshop:users:${workshopId}:${token.slice(-12)}`,
    async () => {
      try {
        const resp = await fetchWithTimeout(`/api/workshops/${encodeURIComponent(workshopId)}/users`, {
          headers: { Authorization: `Bearer ${token}` }
        });
        const data = await resp.json().catch(() => ({}));
        if (!resp.ok || !data?.success || !Array.isArray(data.users)) return null;
        return data.users as RegisteredAccount[];
      } catch {
        return null;
      }
    },
    10_000
  );
}

export async function fetchWorkshopStaffRoster(workshopId: string): Promise<RegisteredAccount[]> {
  const localRoster = getRegisteredAccounts().filter((a) => a.shopId === workshopId && a.isActive !== false);
  const token = getPreferredAuthHeader();
  if (!token || isDeviceOffline()) {
    return localRoster;
  }
  try {
    const resp = await fetchWithTimeout(`/api/workshops/${encodeURIComponent(workshopId)}/staff-roster`, {
      headers: { Authorization: `Bearer ${token}` }
    });
    const data = await resp.json().catch(() => ({}));
    if (resp.ok && data?.success && Array.isArray(data.staff)) {
      const serverStaff = data.staff as RegisteredAccount[];
      // Merge into local registered accounts mirror so offline roster stays fresh (no secrets)
      const others = getRegisteredAccounts().filter((a) => a.shopId !== workshopId);
      setRegisteredAccounts([...serverStaff, ...others]);
      return serverStaff;
    }
  } catch {
    // fallback to local mirror
  }
  return localRoster;
}

export async function switchWorkshopStaffWithPin(payload: {
  shopId: string;
  targetUserId: string;
  pin?: string;
  password?: string;
}): Promise<{
  success: boolean;
  user?: User;
  error?: string;
  isLocked?: boolean;
  remainingSeconds?: number;
}> {
  const token = getWorkshopBearerToken();
  const cleanPin = normalizeNumericDigits(payload.pin || '').trim();
  const cleanPass = (payload.password || '').trim();
  const secret = cleanPin || cleanPass;

  const tryOfflineSwitch = async () => {
    const targetAcc = getRegisteredAccounts().find(
      (a) => a.id === payload.targetUserId && a.shopId === payload.shopId
    );
    if (targetAcc && targetAcc.id === 'usr-demo-alwessam' && !targetAcc.hasPin && !secret) {
      const userObj: User = {
        id: targetAcc.id,
        name: targetAcc.name,
        username: targetAcc.username,
        email: targetAcc.email,
        role: targetAcc.role,
        jobTitle: targetAcc.jobTitle,
        permissions: targetAcc.permissions,
        hasPin: targetAcc.hasPin,
        phone: targetAcc.phone,
        avatar: targetAcc.avatar,
        shopId: targetAcc.shopId,
        shopName: targetAcc.shopName
      };
      setCurrentUser(userObj);
      return { success: true, user: userObj };
    }
    const ver = await verifyWorkshopOfflinePinByUserId(payload.shopId, payload.targetUserId, secret);
    if (ver.isInactive) {
      return { success: false, error: 'هذا الحساب موقوف حالياً من قِبل صاحب المشغل.' };
    }
    if (!ver.found || !ver.valid || !ver.user) {
      return { success: false, error: 'رمز PIN أو كلمة المرور غير صحيحة.' };
    }
    setCurrentUser(ver.user);
    return { success: true, user: ver.user };
  };

  if (!token || isDeviceOffline()) {
    return tryOfflineSwitch();
  }

  try {
    const resp = await fetchWithTimeout('/api/workshops/switch-staff', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`
      },
      body: JSON.stringify({
        targetUserId: payload.targetUserId,
        ...(cleanPin ? { pin: cleanPin } : {}),
        ...(cleanPass ? { password: cleanPass } : {})
      })
    });
    const data = await resp.json().catch(() => ({}));
    if (isOfflineOrGatewayFailure(resp, data)) {
      return tryOfflineSwitch();
    }
    if (!resp.ok || !data?.success || !data?.user || !data?.token) {
      return {
        success: false,
        isLocked: Boolean(data?.isLocked),
        remainingSeconds: Number(data?.remainingSeconds || 0),
        error: data?.error || 'تعذر التحقق من رمز الدخول.'
      };
    }
    setWorkshopBearerToken(data.token);
    const userObj = data.user as User;
    setCurrentUser(userObj);
    if (cleanPin && /^\d{4,6}$/.test(cleanPin)) {
      await cacheWorkshopOfflinePinVerifier(userObj, cleanPin, userObj.username);
    } else if (cleanPass) {
      await cacheWorkshopOfflineVerifier(userObj, cleanPass, userObj.username);
    }
    invalidateCachedGet('workshop:');
    return { success: true, user: userObj };
  } catch {
    return tryOfflineSwitch();
  }
}

export async function createWorkshopUserOnServer(payload: {
  name: string;
  username: string;
  password?: string;
  pin?: string;
  phone?: string;
  email?: string;
  role: UserRole;
  jobTitle?: string;
  permissions?: WorkshopStaffPermission[];
  shopId: string;
  shopName: string;
}): Promise<{ success: boolean; user?: RegisteredAccount; error?: string }> {
  const token = getPreferredAuthHeader();
  const currentActor = getCurrentUser();
  const canCreateOffline =
    isOfflineAdminSessionActive() ||
    Boolean(token) ||
    Boolean(currentActor && currentActor.role === 'owner' && currentActor.shopId === payload.shopId);

  const tryOfflineCreate = async (): Promise<{ success: boolean; user?: RegisteredAccount; error?: string }> => {
    if (!canCreateOffline) {
      return { success: false, error: 'يتطلب الأمر جلسة دخول معتمدة.' };
    }
    const cleanUsername = normalizeAuthIdentifier(payload.username);
    const existing = getRegisteredAccounts().find(
      (a) => normalizeAuthIdentifier(a.username) === cleanUsername
    );
    if (existing) {
      return { success: false, error: 'اسم المستخدم مسجل مسبقاً.' };
    }
    const cleanPin = normalizeNumericDigits(payload.pin || '').trim();
    const localUser: RegisteredAccount = {
      id: generateSecureId('user', 5),
      name: payload.name.trim(),
      username: cleanUsername || payload.username.trim().toLowerCase(),
      email: payload.email?.trim() || `${cleanUsername}@tailor.sa`,
      phone: payload.phone?.trim() || '',
      role: payload.role,
      jobTitle: payload.jobTitle?.trim() || '',
      permissions: payload.permissions,
      hasPin: Boolean(cleanPin),
      shopId: payload.shopId,
      shopName: payload.shopName,
      createdAt: new Date().toISOString().slice(0, 10),
      isActive: true
    };
    if (payload.password?.trim()) {
      await cacheWorkshopOfflineVerifier(localUser, payload.password.trim(), payload.username);
    }
    if (cleanPin && /^\d{4,6}$/.test(cleanPin)) {
      await cacheWorkshopOfflinePinVerifier(localUser, cleanPin, payload.username);
    }
    return { success: true, user: localUser };
  };

  if (!token || isOfflineAdminSessionActive() || isDeviceOffline()) {
    return tryOfflineCreate();
  }

  try {
    const resp = await fetchWithTimeout('/api/workshops/users', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`
      },
      body: JSON.stringify(payload)
    });
    const data = await resp.json().catch(() => ({}));
    if (isOfflineOrGatewayFailure(resp, data)) {
      return tryOfflineCreate();
    }
    if (!resp.ok || !data?.success) {
      return { success: false, error: data?.error || 'تعذر إنشاء الحساب على الخادم.' };
    }
    const createdUser = data.user as RegisteredAccount;
    invalidateCachedGet('workshop:users:');
    if (createdUser && payload.password?.trim()) {
      await cacheWorkshopOfflineVerifier(createdUser, payload.password.trim(), payload.username);
    }
    const cleanPin = normalizeNumericDigits(payload.pin || '').trim();
    if (createdUser && cleanPin && /^\d{4,6}$/.test(cleanPin)) {
      await cacheWorkshopOfflinePinVerifier(createdUser, cleanPin, payload.username);
    }
    return { success: true, user: createdUser };
  } catch {
    return tryOfflineCreate();
  }
}

export async function updateWorkshopUserOnServer(
  userId: string,
  updates: {
    name?: string;
    phone?: string;
    password?: string;
    pin?: string;
    clearPin?: boolean;
    isActive?: boolean;
    shopName?: string;
    role?: UserRole;
    jobTitle?: string;
    permissions?: WorkshopStaffPermission[];
  }
): Promise<{ success: boolean; user?: RegisteredAccount; error?: string }> {
  const token = getPreferredAuthHeader();
  const currentActor = getCurrentUser();
  const canUpdateOffline =
    isOfflineAdminSessionActive() ||
    Boolean(token) ||
    Boolean(currentActor && (currentActor.role === 'owner' || currentActor.id === userId));

  const tryOfflineUpdate = async (): Promise<{ success: boolean; user?: RegisteredAccount; error?: string }> => {
    if (!canUpdateOffline) {
      return { success: false, error: 'يتطلب الأمر جلسة دخول معتمدة.' };
    }
    const acc = getRegisteredAccounts().find((a) => a.id === userId);
    const cleanPin = normalizeNumericDigits(updates.pin || '').trim();
    if (acc) {
      const merged: RegisteredAccount = {
        ...acc,
        ...(updates.name ? { name: updates.name } : {}),
        ...(updates.phone !== undefined ? { phone: updates.phone } : {}),
        ...(updates.shopName ? { shopName: updates.shopName } : {}),
        ...(updates.role ? { role: updates.role } : {}),
        ...(updates.jobTitle !== undefined ? { jobTitle: updates.jobTitle } : {}),
        ...(updates.permissions ? { permissions: updates.permissions } : {}),
        ...(cleanPin ? { hasPin: true } : {}),
        ...(updates.clearPin ? { hasPin: false } : {}),
        ...(typeof updates.isActive === 'boolean' ? { isActive: updates.isActive } : {})
      };
      if (updates.password?.trim()) {
        await cacheWorkshopOfflineVerifier(merged, updates.password.trim());
      } else {
        syncWorkshopOfflineSnapshot(merged);
      }
      if (cleanPin && /^\d{4,6}$/.test(cleanPin)) {
        await cacheWorkshopOfflinePinVerifier(merged, cleanPin);
      }
      if (typeof updates.isActive === 'boolean') {
        setWorkshopOfflineAccountActive(userId, updates.isActive);
      }
      return { success: true, user: merged };
    }
    return { success: true };
  };

  if (!token || isOfflineAdminSessionActive() || isDeviceOffline()) {
    return tryOfflineUpdate();
  }

  try {
    const resp = await fetchWithTimeout(`/api/workshops/users/${encodeURIComponent(userId)}`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`
      },
      body: JSON.stringify(updates)
    });
    const data = await resp.json().catch(() => ({}));
    if (isOfflineOrGatewayFailure(resp, data)) {
      return tryOfflineUpdate();
    }
    if (!resp.ok || !data?.success) {
      return { success: false, error: data?.error || 'تعذر تحديث بيانات المستخدم.' };
    }
    invalidateCachedGet('workshop:users:');
    const updatedUser = data.user as RegisteredAccount;
    const cleanPin = normalizeNumericDigits(updates.pin || '').trim();
    if (updatedUser) {
      if (updates.password?.trim()) {
        await cacheWorkshopOfflineVerifier(updatedUser, updates.password.trim());
      } else {
        syncWorkshopOfflineSnapshot(updatedUser);
      }
      if (cleanPin && /^\d{4,6}$/.test(cleanPin)) {
        await cacheWorkshopOfflinePinVerifier(updatedUser, cleanPin);
      }
      if (typeof updates.isActive === 'boolean') {
        setWorkshopOfflineAccountActive(updatedUser.id, updates.isActive);
      }
    }
    return { success: true, user: updatedUser };
  } catch {
    return tryOfflineUpdate();
  }
}

export async function deleteWorkshopUserOnServer(userId: string): Promise<{ success: boolean; error?: string }> {
  removeWorkshopOfflineAccount(userId);
  invalidateCachedGet('workshop:users:');
  const token = getPreferredAuthHeader();
  if (!token) {
    if (isOfflineAdminSessionActive() || getCurrentUser()?.role === 'owner') {
      return { success: true };
    }
    return { success: false, error: 'يتطلب الأمر جلسة دخول معتمدة.' };
  }
  if (isDeviceOffline()) {
    return { success: true };
  }
  try {
    const resp = await fetchWithTimeout(`/api/workshops/users/${encodeURIComponent(userId)}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${token}` }
    });
    const data = await resp.json().catch(() => ({}));
    if (isOfflineOrGatewayFailure(resp, data)) {
      return { success: true };
    }
    if (!resp.ok || !data?.success) {
      return { success: false, error: data?.error || 'تعذر حذف المستخدم.' };
    }
    return { success: true };
  } catch {
    return { success: true };
  }
}

const PENDING_PROFILE_SYNC_KEY = 'ghorzah_pending_profile_sync_v1';

function readPendingProfileSyncMap(): Record<string, TailorShop> {
  try {
    const raw = localStorage.getItem(PENDING_PROFILE_SYNC_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

function writePendingProfileSyncMap(map: Record<string, TailorShop>): void {
  try {
    if (Object.keys(map).length === 0) {
      localStorage.removeItem(PENDING_PROFILE_SYNC_KEY);
    } else {
      localStorage.setItem(PENDING_PROFILE_SYNC_KEY, JSON.stringify(map));
    }
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('offlineSyncQueueChanged'));
    }
  } catch {
    // non-fatal
  }
}

export function getPendingProfileSyncCount(): number {
  return Object.keys(readPendingProfileSyncMap()).length;
}

export async function flushPendingProfileSync(): Promise<number> {
  const token = getPreferredAuthHeader();
  if (!token || isDeviceOffline()) return 0;
  const pendingMap = readPendingProfileSyncMap();
  const entries = Object.entries(pendingMap);
  if (entries.length === 0) return 0;

  let synced = 0;
  const remaining: Record<string, TailorShop> = { ...pendingMap };

  for (const [shopId, shop] of entries) {
    try {
      const resp = await fetchWithTimeout(`/api/workshops/${encodeURIComponent(shopId)}/profile`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({
          name: shop.name,
          tagline: shop.tagline,
          commercialReg: shop.commercialReg,
          taxNumber: shop.taxNumber,
          city: shop.city,
          address: shop.address,
          phone: shop.phone,
          whatsapp: shop.whatsapp
        })
      }, 6000);
      if (resp.ok) {
        delete remaining[shopId];
        synced++;
      }
    } catch {
      // keep queued for next retry
    }
  }

  writePendingProfileSyncMap(remaining);
  return synced;
}

if (typeof window !== 'undefined') {
  window.addEventListener('online', () => {
    void flushPendingProfileSync();
  });
}

export async function syncWorkshopProfileDisplayToServer(shop: TailorShop): Promise<void> {
  if (!shop?.id) return;
  invalidateCachedGet(`workshop:config:${shop.id}`);
  const token = getPreferredAuthHeader();
  if (!token || isDeviceOffline()) {
    const map = readPendingProfileSyncMap();
    map[shop.id] = shop;
    writePendingProfileSyncMap(map);
    return;
  }
  try {
    const resp = await fetchWithTimeout(`/api/workshops/${encodeURIComponent(shop.id)}/profile`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`
      },
      body: JSON.stringify({
        name: shop.name,
        tagline: shop.tagline,
        commercialReg: shop.commercialReg,
        taxNumber: shop.taxNumber,
        city: shop.city,
        address: shop.address,
        phone: shop.phone,
        whatsapp: shop.whatsapp
      })
    }, 6000);
    if (resp.ok) {
      const map = readPendingProfileSyncMap();
      if (map[shop.id]) {
        delete map[shop.id];
        writePendingProfileSyncMap(map);
      }
    } else {
      const map = readPendingProfileSyncMap();
      map[shop.id] = shop;
      writePendingProfileSyncMap(map);
    }
  } catch {
    const map = readPendingProfileSyncMap();
    map[shop.id] = shop;
    writePendingProfileSyncMap(map);
  }
}

// ============================================================================
// LOCKOUT TELEMETRY & LOGS
// ============================================================================

export const clearAllLockouts = (): void => {
  assertRoleLevel('SUPER_ADMIN', 'فك كافة أقفال النظام والحظر');
  assertAdminPermission('MANAGE_SETTINGS', 'فك كافة أقفال النظام والحظر');
  try {
    localStorage.removeItem(STORAGE_KEYS.SECURITY_ATTEMPTS);
    addSecurityLog({
      id: generateSecureId('sec', 4),
      timestamp: new Date().toLocaleTimeString('ar-SA', { hour: '2-digit', minute: '2-digit', second: '2-digit' }) + ' - ' + new Date().toISOString().slice(0, 10),
      type: 'admin_success',
      identifier: 'SuperAdmin',
      ipOrDevice: 'لوحة التحكم الإدارية',
      details: 'تم فك الحظر ورفع القيود الأمنية عن كافة الحسابات بنجاح بواسطة المدير العام.'
    });
  } catch {
    // safe fallback
  }
};

export const ADMIN_INACTIVITY_LIMIT_MS = 15 * 60 * 1000;

export const getAdminInactivityLimitMs = (): number => {
  try {
    const custom = localStorage.getItem('tailor_admin_inactivity_minutes');
    if (custom !== null) {
      const minutes = parseInt(custom, 10);
      if (!isNaN(minutes) && minutes >= 0) return minutes * 60 * 1000;
    }
  } catch {
    // safe fallback
  }
  return ADMIN_INACTIVITY_LIMIT_MS;
};

export const setAdminInactivityMinutes = (minutes: number): void => {
  try {
    localStorage.setItem('tailor_admin_inactivity_minutes', String(minutes));
  } catch {
    // safe fallback
  }
};

export interface SecurityLogEntry {
  id: string;
  timestamp: string;
  type: 'admin_failed' | 'admin_success' | 'user_failed' | 'user_success' | 'lockout' | 'purge_all';
  identifier: string;
  ipOrDevice: string;
  details: string;
}

const MAX_FAILED_ATTEMPTS = 5;
const LOCKOUT_DURATION_MS = 60 * 1000;

interface AttemptRecord {
  count: number;
  lockedUntil?: number;
  lastAttemptAt: number;
}

export const getSecurityAttemptsMap = (): Record<string, AttemptRecord> => {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.SECURITY_ATTEMPTS);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
};

export const saveSecurityAttemptsMap = (map: Record<string, AttemptRecord>): void => {
  try {
    localStorage.setItem(STORAGE_KEYS.SECURITY_ATTEMPTS, JSON.stringify(map));
  } catch {
    // safe fallback
  }
};

export const getLockoutStatus = (scopeKey: string): { isLocked: boolean; remainingSeconds: number; failedAttempts: number } => {
  const map = getSecurityAttemptsMap();
  const record = map[scopeKey];
  if (!record || !record.lockedUntil) {
    return { isLocked: false, remainingSeconds: 0, failedAttempts: record?.count || 0 };
  }
  const now = Date.now();
  if (record.lockedUntil > now) {
    return { isLocked: true, remainingSeconds: Math.ceil((record.lockedUntil - now) / 1000), failedAttempts: record.count };
  }
  delete map[scopeKey];
  saveSecurityAttemptsMap(map);
  return { isLocked: false, remainingSeconds: 0, failedAttempts: 0 };
};

export const recordFailedAttempt = (
  scopeKey: string,
  identifier: string,
  isAdmin = false
): { isLocked: boolean; remainingAttempts: number; remainingSeconds: number } => {
  const map = getSecurityAttemptsMap();
  const now = Date.now();
  const current = map[scopeKey] || { count: 0, lastAttemptAt: now };
  current.count += 1;
  current.lastAttemptAt = now;

  if (current.count >= MAX_FAILED_ATTEMPTS) {
    current.lockedUntil = now + LOCKOUT_DURATION_MS;
    map[scopeKey] = current;
    saveSecurityAttemptsMap(map);
    addSecurityLog({
      id: generateSecureId('sec', 4),
      timestamp: new Date().toLocaleTimeString('ar-SA', { hour: '2-digit', minute: '2-digit', second: '2-digit' }) + ' - ' + new Date().toISOString().slice(0, 10),
      type: 'lockout',
      identifier: identifier || scopeKey,
      ipOrDevice: isAdmin ? 'بوابة الإدارة العليا' : 'تسجيل دخول مستخدم',
      details: `تم حظر الدخول مؤقتاً بعد استنفاد ${MAX_FAILED_ATTEMPTS} محاولات خاطئة متتالية لمدة دقيقة.`
    });
    return { isLocked: true, remainingAttempts: 0, remainingSeconds: 60 };
  }

  map[scopeKey] = current;
  saveSecurityAttemptsMap(map);
  addSecurityLog({
    id: generateSecureId('sec', 4),
    timestamp: new Date().toLocaleTimeString('ar-SA', { hour: '2-digit', minute: '2-digit', second: '2-digit' }) + ' - ' + new Date().toISOString().slice(0, 10),
    type: isAdmin ? 'admin_failed' : 'user_failed',
    identifier: identifier || scopeKey,
    ipOrDevice: isAdmin ? 'بوابة الإدارة العليا' : 'تسجيل دخول مستخدم',
    details: `محاولة دخول فاشلة (المحاولة ${current.count} من أصل ${MAX_FAILED_ATTEMPTS})`
  });
  return {
    isLocked: false,
    remainingAttempts: MAX_FAILED_ATTEMPTS - current.count,
    remainingSeconds: 0
  };
};

export const clearFailedAttempts = (scopeKey: string, identifier: string, isAdmin = false): void => {
  const map = getSecurityAttemptsMap();
  if (map[scopeKey]) {
    delete map[scopeKey];
    saveSecurityAttemptsMap(map);
  }
  addSecurityLog({
    id: generateSecureId('sec', 4),
    timestamp: new Date().toLocaleTimeString('ar-SA', { hour: '2-digit', minute: '2-digit', second: '2-digit' }) + ' - ' + new Date().toISOString().slice(0, 10),
    type: isAdmin ? 'admin_success' : 'user_success',
    identifier: identifier || scopeKey,
    ipOrDevice: isAdmin ? 'بوابة الإدارة العليا' : 'تسجيل دخول مستخدم',
    details: 'تم تسجيل الدخول بنجاح وتجاوز التحقق الأمني.'
  });
};

export const getSecurityLogs = (): SecurityLogEntry[] => {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.SECURITY_LOGS);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
};

export const addSecurityLog = (entry: SecurityLogEntry): void => {
  try {
    const logs = getSecurityLogs();
    const updated = [entry, ...logs.slice(0, 99)];
    localStorage.setItem(STORAGE_KEYS.SECURITY_LOGS, JSON.stringify(updated));
  } catch {
    // safe fallback
  }
};

export const clearSecurityLogs = (): void => {
  localStorage.removeItem(STORAGE_KEYS.SECURITY_LOGS);
};

// ============================================================================
// WORKSHOP ACCOUNT REGISTRY (Non-credential metadata mirror; secrets reside on server)
// ============================================================================

export function createHashedPasswordRecord(plainPassword: string): { passwordSalt: string; passwordHash: string } {
  const passwordSalt = generateSalt(16);
  const passwordHash = hashPasswordWithSalt(plainPassword.trim(), passwordSalt);
  return { passwordSalt, passwordHash };
}

export function verifyRegisteredAccountPassword(acc: RegisteredAccount, plainInput: string): boolean {
  const clean = plainInput.trim();
  if (!clean) return false;
  if (acc.passwordSalt && acc.passwordHash) {
    return hashPasswordWithSalt(clean, acc.passwordSalt) === acc.passwordHash;
  }
  return false;
}

function sanitizeAccountForStorage(acc: RegisteredAccount): RegisteredAccount {
  const { password: _removedPass, passwordHash: _removedHash, passwordSalt: _removedSalt, ...rest } = acc;
  return rest;
}

export const getRegisteredAccounts = (): RegisteredAccount[] => {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.REGISTERED_ACCOUNTS);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.map(sanitizeAccountForStorage);
  } catch {
    return [];
  }
};

export const setRegisteredAccounts = (accounts: RegisteredAccount[]): void => {
  try {
    const sanitized = accounts.map(sanitizeAccountForStorage);
    localStorage.setItem(STORAGE_KEYS.REGISTERED_ACCOUNTS, JSON.stringify(sanitized));
  } catch {
    // safe fallback
  }
};

export const purgeAllShopsAndAccounts = (): void => {
  assertAdminPermission('PURGE_PLATFORM', 'تصفير شامل وإزالة التشغيلات والحسابات');
  try {
    localStorage.removeItem(STORAGE_KEYS.CURRENT_USER);
    localStorage.setItem(STORAGE_KEYS.LOGGED_OUT, 'true');
    localStorage.setItem(STORAGE_KEYS.REGISTERED_ACCOUNTS, JSON.stringify([]));
    localStorage.removeItem(STORAGE_KEYS.SECURITY_ATTEMPTS);
    purgeAllOfflineAuthVerifiers();
    addSecurityLog({
      id: generateSecureId('sec', 4),
      timestamp: new Date().toLocaleTimeString('ar-SA', { hour: '2-digit', minute: '2-digit', second: '2-digit' }) + ' - ' + new Date().toISOString().slice(0, 10),
      type: 'purge_all',
      identifier: 'SuperAdmin',
      ipOrDevice: 'لوحة التحكم الإدارية',
      details: 'تم إزالة وتصفير جميع التشغيلات والحسابات بالكامل بنجاح.'
    });
  } catch {
    // safe fallback
  }
};

export const saveRegisteredAccount = (accountData: Omit<RegisteredAccount, 'id' | 'createdAt'>): RegisteredAccount => {
  assertAdminPermission('EDIT_USERS', `إنشاء وتفعيل حساب مستخدم جديد (${accountData.username})`);
  const current = getRegisteredAccounts();
  const baseAccount: RegisteredAccount = {
    ...accountData,
    id: generateSecureId('user', 5),
    createdAt: new Date().toISOString().slice(0, 10),
    isActive: accountData.isActive !== false
  };
  const sanitizedAccount = sanitizeAccountForStorage(baseAccount);
  const updated = [sanitizedAccount, ...current];
  localStorage.setItem(STORAGE_KEYS.REGISTERED_ACCOUNTS, JSON.stringify(updated));
  if (accountData.password?.trim()) {
    void createWorkshopUserOnServer({
      name: accountData.name,
      username: accountData.username,
      password: accountData.password.trim(),
      phone: accountData.phone,
      email: accountData.email,
      role: accountData.role,
      shopId: accountData.shopId,
      shopName: accountData.shopName
    }).then((res) => {
      if (res.success && res.user) {
        if (res.user.id && res.user.id !== sanitizedAccount.id) {
          removeWorkshopOfflineAccount(sanitizedAccount.id);
          void cacheWorkshopOfflineVerifier(res.user, accountData.password!.trim(), accountData.username);
        }
        const synced = getRegisteredAccounts().map((a) =>
          a.id === sanitizedAccount.id ? sanitizeAccountForStorage(res.user!) : a
        );
        localStorage.setItem(STORAGE_KEYS.REGISTERED_ACCOUNTS, JSON.stringify(synced));
      } else if (!res.success) {
        removeWorkshopOfflineAccount(sanitizedAccount.id);
        const rolledBack = getRegisteredAccounts().filter((a) => a.id !== sanitizedAccount.id);
        localStorage.setItem(STORAGE_KEYS.REGISTERED_ACCOUNTS, JSON.stringify(rolledBack));
      }
    });
  }
  return sanitizedAccount;
};

export const updateRegisteredAccountPasswordConfirmed = async (
  accountId: string,
  newPass: string
): Promise<{ success: boolean; accounts?: RegisteredAccount[]; error?: string }> => {
  assertAdminPermission('EDIT_USERS', `تعديل كلمة مرور الحساب (${accountId})`);
  const clean = newPass.trim();
  if (clean.length < 4) {
    return { success: false, error: 'يجب ألا تقل كلمة المرور الجديدة عن 4 خانات.' };
  }
  const serverRes = await updateWorkshopUserOnServer(accountId, { password: clean });
  if (!serverRes.success) {
    return { success: false, error: serverRes.error || 'تعذر تحديث كلمة مرور المستخدم على الخادم.' };
  }
  const acc = getRegisteredAccounts().find((a) => a.id === accountId);
  if (acc) {
    await cacheWorkshopOfflineVerifier(acc, clean);
  }
  return { success: true, accounts: getRegisteredAccounts() };
};

export const toggleRegisteredAccountActiveConfirmed = async (
  accountId: string
): Promise<{ success: boolean; accounts?: RegisteredAccount[]; nextActive?: boolean; error?: string }> => {
  assertAdminPermission('EDIT_USERS', `تغيير حالة تفعيل المستخدم (${accountId})`);
  const current = getRegisteredAccounts();
  const target = current.find((acc) => acc.id === accountId);
  if (!target) {
    return { success: false, error: 'المستخدم غير موجود.' };
  }
  const nextActive = target.isActive === false ? true : false;
  const serverRes = await updateWorkshopUserOnServer(accountId, { isActive: nextActive });
  if (!serverRes.success) {
    return { success: false, error: serverRes.error || 'تعذر تحديث حالة المستخدم على الخادم.' };
  }
  const updated = current.map((acc) => (acc.id === accountId ? { ...acc, isActive: nextActive } : acc));
  localStorage.setItem(STORAGE_KEYS.REGISTERED_ACCOUNTS, JSON.stringify(updated));
  setWorkshopOfflineAccountActive(accountId, nextActive);
  return { success: true, accounts: updated, nextActive };
};

export const updateRegisteredAccountPassword = (accountId: string, newPass: string): RegisteredAccount[] => {
  assertAdminPermission('EDIT_USERS', `تعديل كلمة مرور الحساب (${accountId})`);
  const clean = newPass.trim();
  if (clean.length < 4) {
    throw new Error('يجب ألا تقل كلمة المرور الجديدة عن 4 خانات.');
  }
  const acc = getRegisteredAccounts().find((a) => a.id === accountId);
  if (acc) {
    void cacheWorkshopOfflineVerifier(acc, clean);
  }
  void updateWorkshopUserOnServer(accountId, { password: clean });
  return getRegisteredAccounts();
};

export const toggleRegisteredAccountActive = (accountId: string): RegisteredAccount[] => {
  assertAdminPermission('EDIT_USERS', `تغيير حالة تفعيل المستخدم (${accountId})`);
  const current = getRegisteredAccounts();
  let nextActive = true;
  const updated = current.map((acc) => {
    if (acc.id !== accountId) return acc;
    nextActive = acc.isActive === false ? true : false;
    return { ...acc, isActive: nextActive };
  });
  localStorage.setItem(STORAGE_KEYS.REGISTERED_ACCOUNTS, JSON.stringify(updated));
  setWorkshopOfflineAccountActive(accountId, nextActive);
  void updateWorkshopUserOnServer(accountId, { isActive: nextActive });
  return updated;
};

export const updateRegisteredAccount = (
  accountId: string,
  updates: Partial<RegisteredAccount>,
  isInternalSystemUpdate: boolean = false
): RegisteredAccount[] => {
  const isOnlyLastLogin = Object.keys(updates).length === 1 && 'lastLoginAt' in updates;
  if (!isInternalSystemUpdate && !isOnlyLastLogin) {
    try {
      assertAdminPermission('EDIT_USERS', `تعديل بيانات الحساب (${accountId})`);
    } catch (err) {
      const current = getCurrentUser();
      if (!current || current.id !== accountId) {
        throw err;
      }
    }
  }
  const current = getRegisteredAccounts();
  const { password: newPass, ...restUpdates } = updates;
  let updatedTarget: RegisteredAccount | null = null;
  const updated = current.map((acc) => {
    if (acc.id !== accountId) return acc;
    updatedTarget = sanitizeAccountForStorage({ ...acc, ...restUpdates });
    return updatedTarget;
  });
  localStorage.setItem(STORAGE_KEYS.REGISTERED_ACCOUNTS, JSON.stringify(updated));
  if (updatedTarget) {
    if (newPass && newPass.trim().length >= 4) {
      void cacheWorkshopOfflineVerifier(updatedTarget, newPass.trim());
    } else {
      syncWorkshopOfflineSnapshot(updatedTarget);
    }
  }
  if (newPass && newPass.trim().length >= 4) {
    void updateWorkshopUserOnServer(accountId, {
      name: restUpdates.name,
      phone: restUpdates.phone,
      shopName: restUpdates.shopName,
      password: newPass.trim()
    });
  }
  return updated;
};

export const deleteRegisteredAccount = (accountId: string): RegisteredAccount[] => {
  assertAdminPermission('EDIT_USERS', `حذف حساب المستخدم (${accountId})`);
  const current = getRegisteredAccounts();
  const updated = current.filter((acc) => acc.id !== accountId);
  localStorage.setItem(STORAGE_KEYS.REGISTERED_ACCOUNTS, JSON.stringify(updated));
  removeWorkshopOfflineAccount(accountId);
  void deleteWorkshopUserOnServer(accountId);
  return updated;
};

export const getSimulationSession = (): SimulationSession | null => {
  try {
    const raw = sessionStorage.getItem(STORAGE_KEYS.SIMULATION_SESSION);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    return parsed?.isSimulating ? parsed : null;
  } catch {
    return null;
  }
};

export const setSimulationSession = (session: SimulationSession | null): void => {
  try {
    if (!session) {
      sessionStorage.removeItem(STORAGE_KEYS.SIMULATION_SESSION);
    } else {
      sessionStorage.setItem(STORAGE_KEYS.SIMULATION_SESSION, JSON.stringify(session));
    }
  } catch {
    // safe fallback
  }
};

export const clearSimulationSession = (): void => {
  try {
    sessionStorage.removeItem(STORAGE_KEYS.SIMULATION_SESSION);
  } catch {
    // safe fallback
  }
};

export const getCurrentUser = (): User | null => {
  try {
    const simSession = getSimulationSession();
    if (simSession && simSession.isSimulating) {
      return {
        id: `sim-${simSession.shopId}`,
        name: simSession.ownerName || 'مدير المشغل (محاكاة)',
        email: '',
        role: 'owner',
        phone: simSession.shopPhone,
        avatar: '',
        shopId: simSession.shopId,
        shopName: simSession.shopName,
        isSimulation: true
      };
    }

    const isLoggedOut = localStorage.getItem(STORAGE_KEYS.LOGGED_OUT);
    if (isLoggedOut === 'true') {
      return null;
    }
    const raw = localStorage.getItem(STORAGE_KEYS.CURRENT_USER);
    if (!raw) {
      return null;
    }
    const user: User = JSON.parse(raw);
    if (!user || !user.id) return null;

    const accounts = getRegisteredAccounts();
    const matched = accounts.find((a) => a.id === user.id);
    if (matched && matched.isActive === false) {
      localStorage.removeItem(STORAGE_KEYS.CURRENT_USER);
      localStorage.setItem(STORAGE_KEYS.LOGGED_OUT, 'true');
      return null;
    }

    return user;
  } catch {
    return null;
  }
};

export const setCurrentUser = (user: User | null): void => {
  try {
    if (!user) {
      localStorage.removeItem(STORAGE_KEYS.CURRENT_USER);
      localStorage.setItem(STORAGE_KEYS.LOGGED_OUT, 'true');
      clearSimulationSession();
    } else {
      localStorage.removeItem(STORAGE_KEYS.LOGGED_OUT);
      localStorage.setItem(STORAGE_KEYS.CURRENT_USER, JSON.stringify(user));
    }
  } catch {
    // Allow app to continue working in restricted iframe/privacy contexts where storage is blocked
  }
};

let cachedShopProfileRaw: string | null = null;
let cachedShopProfileObj: TailorShop | null = null;

export const getShopProfile = (): TailorShop => {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.SHOP_PROFILE);
    if (!raw) {
      runWithoutCloudMutationEvent(() => saveShopProfile(DEFAULT_SHOP));
      return DEFAULT_SHOP;
    }
    if (raw === cachedShopProfileRaw && cachedShopProfileObj) {
      return cachedShopProfileObj;
    }
    const parsed = JSON.parse(raw);
    if (!parsed) return DEFAULT_SHOP;
    const normalized: TailorShop = {
      ...parsed,
      workshopType: 'thobe'
    };
    cachedShopProfileRaw = raw;
    cachedShopProfileObj = normalized;
    return normalized;
  } catch {
    return DEFAULT_SHOP;
  }
};

export const saveShopProfile = (
  shop: TailorShop,
  options?: { preserveUpdatedAt?: boolean }
): void => {
  const sanitized: TailorShop = {
    ...shop,
    workshopType: 'thobe',
    updatedAt:
      options?.preserveUpdatedAt && shop.updatedAt
        ? shop.updatedAt
        : new Date().toISOString()
  };
  const serialized = JSON.stringify(sanitized);
  try {
    localStorage.setItem(STORAGE_KEYS.SHOP_PROFILE, serialized);
  } catch {
    // Keep in-memory copy even if storage is blocked or full
  }
  cachedShopProfileRaw = serialized;
  cachedShopProfileObj = sanitized;
  dispatchLocalWorkshopMutation('shop');
};

export const renewSubscription = (planId: SubscriptionPlanId, durationUnits: number = 1): TailorShop => {
  const shop = getShopProfile();
  const currentEnd = new Date(shop.subscriptionEndDate);
  const now = new Date();
  const baseDate = currentEnd > now ? currentEnd : now;

  if (planId === 'yearly') {
    baseDate.setFullYear(baseDate.getFullYear() + durationUnits);
  } else if (planId === 'quarterly') {
    baseDate.setMonth(baseDate.getMonth() + 3 * durationUnits);
  } else {
    baseDate.setMonth(baseDate.getMonth() + durationUnits);
  }

  const updated: TailorShop = {
    ...shop,
    planId,
    subscriptionEndDate: baseDate.toISOString().slice(0, 10),
    isTrial: false
  };
  saveShopProfile(updated);
  return updated;
};

export const getRemainingDays = (endDateStr: string): number => {
  if (!endDateStr) return 0;
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const isoMatch = /^(\d{4})-(\d{2})-(\d{2})/.exec(endDateStr.trim());
  const end = isoMatch
    ? new Date(Number(isoMatch[1]), Number(isoMatch[2]) - 1, Number(isoMatch[3]))
    : new Date(endDateStr);
  if (Number.isNaN(end.getTime())) return 0;
  end.setHours(0, 0, 0, 0);
  const diffDays = Math.round((end.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
  return Math.max(0, diffDays);
};

// ---------------------------------------------------------------------------
// Workshop Owner Staff Management (Enforces Plan maxStaff & Tenant Isolation)
// ---------------------------------------------------------------------------
function assertWorkshopOwnerStaffPermission(): User {
  const actor = getCurrentUser();
  if (!actor || actor.role !== 'owner') {
    throw new Error('صلاحية إدارة طاقم العمل مخصصة لصاحب المشغل فقط.');
  }
  return actor;
}

export const getWorkshopStaffAccounts = (shopId: string): RegisteredAccount[] => {
  if (!shopId) return [];
  return getRegisteredAccounts().filter((acc) => acc.shopId === shopId && acc.role !== 'owner');
};

export const toggleWorkshopStaffActive = (shopId: string, accountId: string): RegisteredAccount[] => {
  const owner = assertWorkshopOwnerStaffPermission();
  if (owner.shopId && owner.shopId !== shopId) {
    throw new Error('غير مصرح بتعديل موظفي مشغل آخر.');
  }
  const current = getRegisteredAccounts();
  const target = current.find((a) => a.id === accountId && a.shopId === shopId && a.role !== 'owner');
  if (!target) {
    throw new Error('لم يتم العثور على حساب الموظف في هذا المشغل.');
  }
  const nextActive = target.isActive === false ? true : false;
  const updated = current.map((acc) => (acc.id === accountId ? { ...acc, isActive: nextActive } : acc));
  setRegisteredAccounts(updated);
  setWorkshopOfflineAccountActive(accountId, nextActive);
  void updateWorkshopUserOnServer(accountId, { isActive: nextActive });
  return updated.filter((a) => a.shopId === shopId && a.role !== 'owner');
};

export const updateWorkshopStaffPassword = (
  shopId: string,
  accountId: string,
  newPassword: string
): RegisteredAccount[] => {
  const owner = assertWorkshopOwnerStaffPermission();
  if (owner.shopId && owner.shopId !== shopId) {
    throw new Error('غير مصرح بتعديل كلمات مرور موظفي مشغل آخر.');
  }
  const clean = newPassword.trim();
  if (!clean || clean.length < 4) {
    throw new Error('يجب أن تكون كلمة المرور 4 خانات على الأقل.');
  }
  const current = getRegisteredAccounts();
  const target = current.find((a) => a.id === accountId && a.shopId === shopId && a.role !== 'owner');
  if (!target) {
    throw new Error('لم يتم العثور على حساب الموظف في هذا المشغل.');
  }
  void cacheWorkshopOfflineVerifier(target, clean);
  void updateWorkshopUserOnServer(accountId, { password: clean });
  return current.filter((a) => a.shopId === shopId && a.role !== 'owner');
};

export const deleteWorkshopStaffAccount = (shopId: string, accountId: string): RegisteredAccount[] => {
  const owner = assertWorkshopOwnerStaffPermission();
  if (owner.shopId && owner.shopId !== shopId) {
    throw new Error('غير مصرح بحذف موظفي مشغل آخر.');
  }
  const current = getRegisteredAccounts();
  const target = current.find((a) => a.id === accountId && a.shopId === shopId && a.role !== 'owner');
  if (!target) {
    throw new Error('لم يتم العثور على حساب الموظف في هذا المشغل.');
  }
  const updated = current.filter((a) => a.id !== accountId);
  setRegisteredAccounts(updated);
  removeWorkshopOfflineAccount(accountId);
  void deleteWorkshopUserOnServer(accountId);
  return updated.filter((a) => a.shopId === shopId && a.role !== 'owner');
};
