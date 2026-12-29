import type {
  TailorShop,
  PlatformPlanConfig,
  SupportTicket,
  SupportTicketPriority,
  SupportTicketStatus,
  SupportTicketCategory,
  SystemMonitoringSnapshot,
  SystemErrorRecord,
  FinanceLedgerEntry,
  FinancePaymentStatus,
  FinanceEntryType,
  GlobalPlatformSettings,
  AlertTriageRecord,
  AlertTriageStatus,
  ShopFeatures,
  ShopProductTypes
} from '../types';
import { getAdminBearerToken } from '../utils/sessionTokens';
import { fetchWithTimeout } from '../utils/offlineAuth';

interface ApiResult<T> {
  success: boolean;
  data?: T;
  error?: string;
}

function getAuthHeaders(includeJson = false): Record<string, string> {
  const token = getAdminBearerToken();
  const headers: Record<string, string> = {};
  if (token) headers.Authorization = `Bearer ${token}`;
  if (includeJson) headers['Content-Type'] = 'application/json';
  return headers;
}

async function adminRequest<T>(
  url: string,
  options: { method?: string; body?: unknown; timeoutMs?: number } = {}
): Promise<ApiResult<T>> {
  const token = getAdminBearerToken();
  if (!token) {
    return { success: false, error: 'جلسة الإدارة غير نشطة على الخادم.' };
  }
  try {
    const resp = await fetchWithTimeout(
      url,
      {
        method: options.method || 'GET',
        headers: getAuthHeaders(options.body !== undefined),
        body: options.body !== undefined ? JSON.stringify(options.body) : undefined
      },
      options.timeoutMs ?? 8000
    );
    const json = await resp.json().catch(() => ({}));
    if (!resp.ok || json?.success === false) {
      return {
        success: false,
        error: typeof json?.error === 'string' ? json.error : `تعذر تنفيذ العملية (HTTP ${resp.status}).`
      };
    }
    return { success: true, data: json as T };
  } catch {
    return { success: false, error: 'تعذر الاتصال بالخادم.' };
  }
}

// ============================================================================
// 1. REAL SYSTEM MONITORING & ERROR TRACKING
// ============================================================================

export async function fetchMonitoringSnapshotApi(): Promise<ApiResult<SystemMonitoringSnapshot>> {
  const res = await adminRequest<{ success: boolean; snapshot: SystemMonitoringSnapshot }>('/api/admin/monitoring');
  if (!res.success || !res.data?.snapshot) {
    return { success: false, error: res.error || 'تعذر جلب حالة النظام.' };
  }
  return { success: true, data: res.data.snapshot };
}

export async function updateSystemErrorStatusApi(
  errorId: string,
  status: SystemErrorRecord['status'],
  resolutionNote?: string
): Promise<ApiResult<SystemErrorRecord>> {
  const res = await adminRequest<{ success: boolean; errorRecord: SystemErrorRecord }>(
    `/api/admin/monitoring/errors/${encodeURIComponent(errorId)}`,
    {
      method: 'PATCH',
      body: { status, resolutionNote }
    }
  );
  if (!res.success || !res.data?.errorRecord) {
    return { success: false, error: res.error || 'تعذر تحديث حالة الخطأ.' };
  }
  return { success: true, data: res.data.errorRecord };
}

// ============================================================================
// 2. DYNAMIC SUBSCRIPTION PLANS CATALOG
// ============================================================================

export async function fetchPlatformPlansApi(): Promise<ApiResult<PlatformPlanConfig[]>> {
  const res = await adminRequest<{ success: boolean; plans: PlatformPlanConfig[] }>('/api/admin/plans');
  if (!res.success || !Array.isArray(res.data?.plans)) {
    return { success: false, error: res.error || 'تعذر جلب الباقات.' };
  }
  return { success: true, data: res.data.plans };
}

export async function createPlatformPlanApi(
  plan: Partial<PlatformPlanConfig> & { name: string }
): Promise<ApiResult<PlatformPlanConfig>> {
  const res = await adminRequest<{ success: boolean; plan: PlatformPlanConfig }>('/api/admin/plans', {
    method: 'POST',
    body: plan
  });
  if (!res.success || !res.data?.plan) {
    return { success: false, error: res.error || 'تعذر إنشاء الباقة.' };
  }
  return { success: true, data: res.data.plan };
}

export async function updatePlatformPlanApi(
  planId: string,
  patch: Partial<PlatformPlanConfig>
): Promise<ApiResult<PlatformPlanConfig>> {
  const res = await adminRequest<{ success: boolean; plan: PlatformPlanConfig }>(
    `/api/admin/plans/${encodeURIComponent(planId)}`,
    {
      method: 'PATCH',
      body: patch
    }
  );
  if (!res.success || !res.data?.plan) {
    return { success: false, error: res.error || 'تعذر تحديث الباقة.' };
  }
  return { success: true, data: res.data.plan };
}

// ============================================================================
// 3. FINANCIAL & REVENUE CONTROL LEDGER
// ============================================================================

export async function fetchFinanceLedgerApi(): Promise<ApiResult<FinanceLedgerEntry[]>> {
  const res = await adminRequest<{ success: boolean; entries: FinanceLedgerEntry[] }>('/api/admin/finance/ledger');
  if (!res.success || !Array.isArray(res.data?.entries)) {
    return { success: false, error: res.error || 'تعذر جلب السجل المالي.' };
  }
  return { success: true, data: res.data.entries };
}

export async function createFinanceLedgerEntryApi(payload: {
  workshopId: string;
  workshopName: string;
  planId?: string;
  planName?: string;
  type: FinanceEntryType;
  paymentStatus: FinancePaymentStatus;
  grossAmount: number;
  discountAmount?: number;
  paymentMethod?: FinanceLedgerEntry['paymentMethod'];
  periodLabel?: string;
  reason?: string;
  referenceCode?: string;
}): Promise<ApiResult<FinanceLedgerEntry>> {
  const res = await adminRequest<{ success: boolean; entry: FinanceLedgerEntry }>('/api/admin/finance/ledger', {
    method: 'POST',
    body: payload
  });
  if (!res.success || !res.data?.entry) {
    return { success: false, error: res.error || 'تعذر تسجيل القيد المالي.' };
  }
  return { success: true, data: res.data.entry };
}

export async function updateFinanceLedgerStatusApi(
  entryId: string,
  paymentStatus: FinancePaymentStatus,
  referenceCode?: string
): Promise<ApiResult<FinanceLedgerEntry>> {
  const res = await adminRequest<{ success: boolean; entry: FinanceLedgerEntry }>(
    `/api/admin/finance/ledger/${encodeURIComponent(entryId)}`,
    {
      method: 'PATCH',
      body: { paymentStatus, referenceCode }
    }
  );
  if (!res.success || !res.data?.entry) {
    return { success: false, error: res.error || 'تعذر تحديث حالة القيد المالي.' };
  }
  return { success: true, data: res.data.entry };
}

// ============================================================================
// 4. SUPPORT TICKETS & INTERNAL NOTES
// ============================================================================

export async function fetchSupportTicketsApi(): Promise<ApiResult<SupportTicket[]>> {
  const res = await adminRequest<{ success: boolean; tickets: SupportTicket[] }>('/api/admin/support/tickets');
  if (!res.success || !Array.isArray(res.data?.tickets)) {
    return { success: false, error: res.error || 'تعذر جلب تذاكر الدعم.' };
  }
  return { success: true, data: res.data.tickets };
}

export async function createSupportTicketApi(payload: {
  workshopId: string;
  workshopName: string;
  subject: string;
  description: string;
  category?: SupportTicketCategory;
  priority?: SupportTicketPriority;
  assignedAdminId?: string;
  assignedAdminName?: string;
}): Promise<ApiResult<SupportTicket>> {
  const res = await adminRequest<{ success: boolean; ticket: SupportTicket }>('/api/admin/support/tickets', {
    method: 'POST',
    body: payload
  });
  if (!res.success || !res.data?.ticket) {
    return { success: false, error: res.error || 'تعذر إنشاء تذكرة الدعم.' };
  }
  return { success: true, data: res.data.ticket };
}

export async function updateSupportTicketApi(
  ticketId: string,
  patch: {
    status?: SupportTicketStatus;
    priority?: SupportTicketPriority;
    category?: SupportTicketCategory;
    assignedAdminId?: string;
    assignedAdminName?: string;
  }
): Promise<ApiResult<SupportTicket>> {
  const res = await adminRequest<{ success: boolean; ticket: SupportTicket }>(
    `/api/admin/support/tickets/${encodeURIComponent(ticketId)}`,
    {
      method: 'PATCH',
      body: patch
    }
  );
  if (!res.success || !res.data?.ticket) {
    return { success: false, error: res.error || 'تعذر تحديث تذكرة الدعم.' };
  }
  return { success: true, data: res.data.ticket };
}

export async function addSupportTicketReplyApi(
  ticketId: string,
  message: string,
  isInternalNote: boolean
): Promise<ApiResult<SupportTicket>> {
  const res = await adminRequest<{ success: boolean; ticket: SupportTicket }>(
    `/api/admin/support/tickets/${encodeURIComponent(ticketId)}/replies`,
    {
      method: 'POST',
      body: { message, isInternalNote }
    }
  );
  if (!res.success || !res.data?.ticket) {
    return { success: false, error: res.error || 'تعذر إضافة الرد.' };
  }
  return { success: true, data: res.data.ticket };
}

// ============================================================================
// 5. GLOBAL PLATFORM SETTINGS
// ============================================================================

const GLOBAL_SETTINGS_CACHE_KEY = 'ghurza_global_platform_settings_cache_v1';

export const DEFAULT_GLOBAL_PLATFORM_SETTINGS: GlobalPlatformSettings = {
  platformName: 'غُرزة السحابية لإدارة المشاغل',
  supportPhone: '0555000001',
  supportWhatsapp: '966555000001',
  supportEmail: 'support@ghorza.sa',
  allowPublicRegistration: false,
  defaultTrialDays: 14,
  defaultPlanId: 'trial',
  defaultCurrency: 'ر.س',
  expiryWarningDays: 10,
  errorRateAlertThresholdPct: 5,
  aiAssistantEnabled: true,
  aiDemoHourlyLimit: 5,
  defaultFeatures: {
    fabricCalculator: true,
    tailorGuide: true,
    thobeCustomizer: true,
    whatsappAlerts: true,
    dataExport: true,
    staffManagement: true
  },
  defaultProductTypes: {
    thobe: true,
    yalak: true,
    shirt: true,
    pants: true,
    suit: true
  }
};

export function normalizeGlobalPlatformSettings(
  input?: Partial<GlobalPlatformSettings> | null
): GlobalPlatformSettings {
  const src: Partial<GlobalPlatformSettings> = input && typeof input === 'object' ? input : {};
  const rawFeatures: Partial<ShopFeatures> =
    src.defaultFeatures && typeof src.defaultFeatures === 'object' ? src.defaultFeatures : {};
  const rawProductTypes: Partial<ShopProductTypes> =
    src.defaultProductTypes && typeof src.defaultProductTypes === 'object'
      ? src.defaultProductTypes
      : {};

  const defaultProductTypes: ShopProductTypes = {
    thobe:
      typeof rawProductTypes.thobe === 'boolean'
        ? rawProductTypes.thobe
        : DEFAULT_GLOBAL_PLATFORM_SETTINGS.defaultProductTypes.thobe,
    yalak:
      typeof rawProductTypes.yalak === 'boolean'
        ? rawProductTypes.yalak
        : DEFAULT_GLOBAL_PLATFORM_SETTINGS.defaultProductTypes.yalak,
    shirt:
      typeof rawProductTypes.shirt === 'boolean'
        ? rawProductTypes.shirt
        : DEFAULT_GLOBAL_PLATFORM_SETTINGS.defaultProductTypes.shirt,
    pants:
      typeof rawProductTypes.pants === 'boolean'
        ? rawProductTypes.pants
        : DEFAULT_GLOBAL_PLATFORM_SETTINGS.defaultProductTypes.pants,
    suit:
      typeof rawProductTypes.suit === 'boolean'
        ? rawProductTypes.suit
        : DEFAULT_GLOBAL_PLATFORM_SETTINGS.defaultProductTypes.suit
  };
  if (!Object.values(defaultProductTypes).some(Boolean)) {
    defaultProductTypes.thobe = true;
  }

  return {
    platformName:
      typeof src.platformName === 'string' && src.platformName.trim()
        ? src.platformName
        : DEFAULT_GLOBAL_PLATFORM_SETTINGS.platformName,
    supportPhone:
      typeof src.supportPhone === 'string'
        ? src.supportPhone
        : DEFAULT_GLOBAL_PLATFORM_SETTINGS.supportPhone,
    supportWhatsapp:
      typeof src.supportWhatsapp === 'string'
        ? src.supportWhatsapp
        : DEFAULT_GLOBAL_PLATFORM_SETTINGS.supportWhatsapp,
    supportEmail:
      typeof src.supportEmail === 'string'
        ? src.supportEmail
        : DEFAULT_GLOBAL_PLATFORM_SETTINGS.supportEmail,
    allowPublicRegistration:
      typeof src.allowPublicRegistration === 'boolean'
        ? src.allowPublicRegistration
        : DEFAULT_GLOBAL_PLATFORM_SETTINGS.allowPublicRegistration,
    defaultTrialDays: Math.max(
      1,
      Math.min(
        90,
        Math.round(Number(src.defaultTrialDays) || DEFAULT_GLOBAL_PLATFORM_SETTINGS.defaultTrialDays)
      )
    ),
    defaultPlanId:
      typeof src.defaultPlanId === 'string' && src.defaultPlanId.trim()
        ? src.defaultPlanId
        : DEFAULT_GLOBAL_PLATFORM_SETTINGS.defaultPlanId,
    defaultCurrency:
      typeof src.defaultCurrency === 'string' && src.defaultCurrency.trim()
        ? src.defaultCurrency
        : DEFAULT_GLOBAL_PLATFORM_SETTINGS.defaultCurrency,
    expiryWarningDays: Math.max(
      1,
      Math.min(
        60,
        Math.round(Number(src.expiryWarningDays) || DEFAULT_GLOBAL_PLATFORM_SETTINGS.expiryWarningDays)
      )
    ),
    errorRateAlertThresholdPct: Math.max(
      1,
      Math.min(
        50,
        Math.round(
          Number(src.errorRateAlertThresholdPct) ||
            DEFAULT_GLOBAL_PLATFORM_SETTINGS.errorRateAlertThresholdPct
        )
      )
    ),
    aiAssistantEnabled:
      typeof src.aiAssistantEnabled === 'boolean'
        ? src.aiAssistantEnabled
        : DEFAULT_GLOBAL_PLATFORM_SETTINGS.aiAssistantEnabled,
    aiDemoHourlyLimit: Math.max(
      1,
      Math.min(
        100,
        Math.round(Number(src.aiDemoHourlyLimit) || DEFAULT_GLOBAL_PLATFORM_SETTINGS.aiDemoHourlyLimit)
      )
    ),
    defaultFeatures: {
      fabricCalculator:
        typeof rawFeatures.fabricCalculator === 'boolean'
          ? rawFeatures.fabricCalculator
          : DEFAULT_GLOBAL_PLATFORM_SETTINGS.defaultFeatures.fabricCalculator,
      tailorGuide:
        typeof rawFeatures.tailorGuide === 'boolean'
          ? rawFeatures.tailorGuide
          : DEFAULT_GLOBAL_PLATFORM_SETTINGS.defaultFeatures.tailorGuide,
      thobeCustomizer:
        typeof rawFeatures.thobeCustomizer === 'boolean'
          ? rawFeatures.thobeCustomizer
          : DEFAULT_GLOBAL_PLATFORM_SETTINGS.defaultFeatures.thobeCustomizer,
      whatsappAlerts:
        typeof rawFeatures.whatsappAlerts === 'boolean'
          ? rawFeatures.whatsappAlerts
          : DEFAULT_GLOBAL_PLATFORM_SETTINGS.defaultFeatures.whatsappAlerts,
      dataExport:
        typeof rawFeatures.dataExport === 'boolean'
          ? rawFeatures.dataExport
          : DEFAULT_GLOBAL_PLATFORM_SETTINGS.defaultFeatures.dataExport,
      staffManagement:
        typeof rawFeatures.staffManagement === 'boolean'
          ? rawFeatures.staffManagement
          : DEFAULT_GLOBAL_PLATFORM_SETTINGS.defaultFeatures.staffManagement
    },
    defaultProductTypes,
    updatedAt: typeof src.updatedAt === 'string' ? src.updatedAt : undefined,
    updatedBy: typeof src.updatedBy === 'string' ? src.updatedBy : undefined
  };
}

export function loadCachedGlobalPlatformSettings(): GlobalPlatformSettings {
  try {
    if (typeof localStorage === 'undefined') {
      return normalizeGlobalPlatformSettings(DEFAULT_GLOBAL_PLATFORM_SETTINGS);
    }
    const raw = localStorage.getItem(GLOBAL_SETTINGS_CACHE_KEY);
    if (!raw) return normalizeGlobalPlatformSettings(DEFAULT_GLOBAL_PLATFORM_SETTINGS);
    const parsed = JSON.parse(raw);
    return normalizeGlobalPlatformSettings(parsed);
  } catch {
    return normalizeGlobalPlatformSettings(DEFAULT_GLOBAL_PLATFORM_SETTINGS);
  }
}

export function saveCachedGlobalPlatformSettings(
  settings: Partial<GlobalPlatformSettings>
): GlobalPlatformSettings {
  const normalized = normalizeGlobalPlatformSettings(settings);
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(GLOBAL_SETTINGS_CACHE_KEY, JSON.stringify(normalized));
    }
  } catch {
    // ignore storage quota errors
  }
  return normalized;
}

export async function fetchGlobalPlatformSettingsApi(): Promise<
  ApiResult<GlobalPlatformSettings> & { source?: 'server' | 'local' }
> {
  const res = await adminRequest<{ success: boolean; settings: GlobalPlatformSettings }>(
    '/api/admin/platform-settings'
  );
  if (!res.success || !res.data?.settings) {
    return {
      success: false,
      error: res.error || 'تعذر جلب الإعدادات العامة للمنصة.'
    };
  }
  const normalized = saveCachedGlobalPlatformSettings(res.data.settings);
  return { success: true, data: normalized, source: 'server' };
}

export async function saveGlobalPlatformSettingsApi(
  patch: Partial<GlobalPlatformSettings>
): Promise<ApiResult<GlobalPlatformSettings> & { persistedTo?: 'server' | 'local' }> {
  const token = getAdminBearerToken();
  if (!token) {
    const localSaved = saveCachedGlobalPlatformSettings({
      ...loadCachedGlobalPlatformSettings(),
      ...patch,
      updatedAt: new Date().toISOString(),
      updatedBy: 'حفظ محلي (جلسة سحابية/دون خادم)'
    });
    return { success: true, data: localSaved, persistedTo: 'local' };
  }

  try {
    const resp = await fetchWithTimeout(
      '/api/admin/platform-settings',
      {
        method: 'PUT',
        headers: getAuthHeaders(true),
        body: JSON.stringify(patch)
      },
      8000
    );
    const json = await resp.json().catch(() => ({}));
    if (resp.ok && json?.success !== false && json?.settings) {
      const normalized = saveCachedGlobalPlatformSettings(json.settings);
      return { success: true, data: normalized, persistedTo: 'server' };
    }
    // Preserve explicit authorization/validation rejections from server
    if (resp.status === 400 || resp.status === 401 || resp.status === 403) {
      return {
        success: false,
        error:
          typeof json?.error === 'string'
            ? json.error
            : `غير مصرح بحفظ إعدادات المنصة (HTTP ${resp.status}).`
      };
    }
    // Network/5xx fallback to local cache so admin work isn't lost
    const localSaved = saveCachedGlobalPlatformSettings({
      ...loadCachedGlobalPlatformSettings(),
      ...patch,
      updatedAt: new Date().toISOString(),
      updatedBy: 'حفظ محلي مؤقت'
    });
    return { success: true, data: localSaved, persistedTo: 'local' };
  } catch {
    const localSaved = saveCachedGlobalPlatformSettings({
      ...loadCachedGlobalPlatformSettings(),
      ...patch,
      updatedAt: new Date().toISOString(),
      updatedBy: 'حفظ محلي مؤقت'
    });
    return { success: true, data: localSaved, persistedTo: 'local' };
  }
}

// ============================================================================
// 6. ALERT TRIAGE STATE
// ============================================================================

export async function fetchAlertTriageMapApi(): Promise<ApiResult<Record<string, AlertTriageRecord>>> {
  const res = await adminRequest<{ success: boolean; triage: Record<string, AlertTriageRecord> }>('/api/admin/alerts/triage');
  if (!res.success || !res.data?.triage) {
    return { success: false, error: res.error || 'تعذر جلب حالة التنبيهات.' };
  }
  return { success: true, data: res.data.triage };
}

export async function updateAlertTriageApi(
  alertId: string,
  status: AlertTriageStatus,
  note?: string
): Promise<ApiResult<AlertTriageRecord>> {
  const res = await adminRequest<{ success: boolean; record: AlertTriageRecord }>(
    `/api/admin/alerts/triage/${encodeURIComponent(alertId)}`,
    {
      method: 'PUT',
      body: { status, note }
    }
  );
  if (!res.success || !res.data?.record) {
    return { success: false, error: res.error || 'تعذر تحديث حالة التنبيه.' };
  }
  return { success: true, data: res.data.record };
}

// ============================================================================
// 7. BATCH FEATURES, SAFE ARCHIVE/RESTORE & REASON-TRACKED SHOP PATCH
// ============================================================================

export async function batchUpdateShopFeaturesApi(payload: {
  shopIds: string[];
  featuresEnabled?: Partial<ShopFeatures>;
  availableProductTypes?: Partial<ShopProductTypes>;
  reason: string;
}): Promise<ApiResult<{ updatedCount: number; shops: TailorShop[] }>> {
  const res = await adminRequest<{ success: boolean; updatedCount: number; shops: TailorShop[] }>(
    '/api/admin/shops/batch-features',
    {
      method: 'POST',
      body: payload
    }
  );
  if (!res.success || !res.data) {
    return { success: false, error: res.error || 'تعذر تحديث المزايا الجماعية.' };
  }
  return {
    success: true,
    data: {
      updatedCount: Number(res.data.updatedCount || 0),
      shops: Array.isArray(res.data.shops) ? res.data.shops : []
    }
  };
}

export async function archiveWorkshopApi(shopId: string, reason: string): Promise<ApiResult<TailorShop>> {
  const res = await adminRequest<{ success: boolean; shop: TailorShop }>(
    `/api/admin/shops/${encodeURIComponent(shopId)}/archive`,
    {
      method: 'POST',
      body: { reason }
    }
  );
  if (!res.success || !res.data?.shop) {
    return { success: false, error: res.error || 'تعذر أرشفة المشغل.' };
  }
  return { success: true, data: res.data.shop };
}

export async function restoreWorkshopApi(shopId: string, reason?: string): Promise<ApiResult<TailorShop>> {
  const res = await adminRequest<{ success: boolean; shop: TailorShop }>(
    `/api/admin/shops/${encodeURIComponent(shopId)}/restore`,
    {
      method: 'POST',
      body: { reason }
    }
  );
  if (!res.success || !res.data?.shop) {
    return { success: false, error: res.error || 'تعذر استعادة المشغل.' };
  }
  return { success: true, data: res.data.shop };
}

export async function patchShopOnServerWithReason(
  shopId: string,
  patch: Partial<TailorShop> & { reason?: string }
): Promise<ApiResult<TailorShop>> {
  const res = await adminRequest<{ success: boolean; shop: TailorShop }>(
    `/api/admin/shops/${encodeURIComponent(shopId)}`,
    {
      method: 'PATCH',
      body: patch
    }
  );
  if (!res.success || !res.data?.shop) {
    return { success: false, error: res.error || 'تعذر حفظ التعديلات على الخادم.' };
  }
  return { success: true, data: res.data.shop };
}
