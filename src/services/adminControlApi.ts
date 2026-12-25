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

export async function fetchGlobalPlatformSettingsApi(): Promise<ApiResult<GlobalPlatformSettings>> {
  const res = await adminRequest<{ success: boolean; settings: GlobalPlatformSettings }>('/api/admin/platform-settings');
  if (!res.success || !res.data?.settings) {
    return { success: false, error: res.error || 'تعذر جلب الإعدادات العامة للمنصة.' };
  }
  return { success: true, data: res.data.settings };
}

export async function saveGlobalPlatformSettingsApi(
  patch: Partial<GlobalPlatformSettings>
): Promise<ApiResult<GlobalPlatformSettings>> {
  const res = await adminRequest<{ success: boolean; settings: GlobalPlatformSettings }>('/api/admin/platform-settings', {
    method: 'PUT',
    body: patch
  });
  if (!res.success || !res.data?.settings) {
    return { success: false, error: res.error || 'تعذر حفظ الإعدادات العامة.' };
  }
  return { success: true, data: res.data.settings };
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
