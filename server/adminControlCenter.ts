import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import type { Request, Response, NextFunction } from 'express';
import { JsonCacheStore } from './jsonCacheStore.ts';
import type {
  AlertTriageRecord,
  AlertTriageStatus,
  FinanceEntryType,
  FinanceLedgerEntry,
  FinancePaymentStatus,
  GlobalPlatformSettings,
  PlatformPlanConfig,
  ShopFeatures,
  ShopProductTypes,
  SupportTicket,
  SupportTicketCategory,
  SupportTicketPriority,
  SupportTicketReply,
  SupportTicketStatus,
  SystemErrorRecord,
  SystemErrorSeverity,
  SystemErrorStatus,
  SystemMonitoringSnapshot
} from '../src/types.ts';

const DATA_DIR = path.resolve(process.cwd(), '.data');
const PLANS_FILE = path.join(DATA_DIR, 'platform-plans.json');
const TICKETS_FILE = path.join(DATA_DIR, 'support-tickets.json');
const FINANCE_FILE = path.join(DATA_DIR, 'finance-ledger.json');
const SETTINGS_FILE = path.join(DATA_DIR, 'platform-settings.json');
const ERRORS_FILE = path.join(DATA_DIR, 'system-errors.json');
const ALERT_TRIAGE_FILE = path.join(DATA_DIR, 'alert-triage.json');

const store = new JsonCacheStore();

function ensureDataDir(): void {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true, mode: 0o700 });
  }
}

function sanitizeText(input: unknown, maxLength = 500): string {
  if (typeof input !== 'string') return '';
  return input
    .replace(/<[^>]*>/g, '')
    .replace(/[<>'"]/g, '')
    .trim()
    .slice(0, maxLength);
}

const DEFAULT_FEATURES: ShopFeatures = {
  fabricCalculator: true,
  tailorGuide: true,
  thobeCustomizer: true,
  whatsappAlerts: true,
  dataExport: true,
  staffManagement: true
};

const DEFAULT_PRODUCT_TYPES: ShopProductTypes = {
  thobe: true,
  yalak: true,
  shirt: true,
  pants: true,
  suit: true
};

export const DEFAULT_PLATFORM_PLANS: PlatformPlanConfig[] = [
  {
    id: 'trial',
    name: 'الفترة التجريبية (14 يوم)',
    description: 'تجربة كاملة لإمكانات غُرزة قبل التفعيل التجاري',
    price: 0,
    monthlyEquivalent: 0,
    durationDays: 14,
    trialDays: 14,
    maxStaff: 3,
    maxOrdersMonthly: 100,
    features: { ...DEFAULT_FEATURES, dataExport: false },
    productTypes: { ...DEFAULT_PRODUCT_TYPES },
    highlights: ['تقييم شامل لمدة 14 يوماً', 'حتى 3 مستخدمين و 100 طلب شهرياً', 'جميع قوالب التفصيل الأساسية'],
    isActive: true,
    isSystemDefault: true
  },
  {
    id: 'monthly',
    name: 'الباقة الشهرية',
    description: 'مرونة شهرية للمشاغل الفردية والناشئة',
    price: 150,
    monthlyEquivalent: 150,
    durationDays: 30,
    trialDays: 7,
    maxStaff: 5,
    maxOrdersMonthly: 350,
    features: { ...DEFAULT_FEATURES },
    productTypes: { ...DEFAULT_PRODUCT_TYPES },
    highlights: ['حتى 5 موظفين و 350 طلباً شهرياً', 'مخصص الثوب وإشعارات واتساب', 'تقارير مالية ومخزون كامل'],
    isActive: true,
    isSystemDefault: true
  },
  {
    id: 'quarterly',
    name: 'الباقة الربع سنوية',
    description: 'توفير أفضل للمشاغل المستقرة مع حد أعلى للطلبات',
    price: 400,
    monthlyEquivalent: 133,
    durationDays: 90,
    trialDays: 14,
    maxStaff: 10,
    maxOrdersMonthly: 1000,
    features: { ...DEFAULT_FEATURES },
    productTypes: { ...DEFAULT_PRODUCT_TYPES },
    highlights: ['حتى 10 موظفين و 1,000 طلب شهرياً', 'مزامنة سحابية وتصدير CSV/JSON', 'أولوية في الدعم الفني'],
    isActive: true,
    isSystemDefault: true
  },
  {
    id: 'yearly',
    name: 'الباقة السنوية الاحترافية',
    description: 'للمشاغل المتقدمة ذات الفروع والضغط التشغيلي العالي',
    price: 1400,
    monthlyEquivalent: 117,
    durationDays: 365,
    trialDays: 14,
    maxStaff: 25,
    maxOrdersMonthly: 'unlimited',
    features: { ...DEFAULT_FEATURES },
    productTypes: { ...DEFAULT_PRODUCT_TYPES },
    highlights: ['طلبات غير محدودة وحتى 25 موظفاً', 'جميع الوحدات والتفصيل المتعدد', 'دعم مخصص وحفظ احتياطي كامل'],
    isActive: true,
    isSystemDefault: true
  },
  {
    id: 'basic',
    name: 'الباقة الأساسية',
    description: 'باقة اقتصادية للمشاغل الصغيرة',
    price: 149,
    monthlyEquivalent: 149,
    durationDays: 30,
    trialDays: 7,
    maxStaff: 4,
    maxOrdersMonthly: 250,
    features: { ...DEFAULT_FEATURES, dataExport: false },
    productTypes: { thobe: true, yalak: false, shirt: false, pants: false, suit: false },
    highlights: ['مخصصة لتفصيل الأثواب', 'حتى 4 موظفين و 250 طلباً شهرياً'],
    isActive: true,
    isSystemDefault: true
  },
  {
    id: 'pro',
    name: 'الباقة الذهبية (المشاغل المتميزة)',
    description: 'للمشاغل المتكاملة ذات خطوط التفصيل المتعددة',
    price: 299,
    monthlyEquivalent: 299,
    durationDays: 30,
    trialDays: 14,
    maxStaff: 15,
    maxOrdersMonthly: 1500,
    features: { ...DEFAULT_FEATURES },
    productTypes: { ...DEFAULT_PRODUCT_TYPES },
    highlights: ['حتى 15 موظفاً و 1,500 طلب شهرياً', 'كامل الوحدات والمخصصات البصرية'],
    isActive: true,
    isSystemDefault: true
  },
  {
    id: 'enterprise',
    name: 'باقة الفروع والمصانع',
    description: 'للعلامات التجارية والمشاغل متعددة الفروع والمصانع',
    price: 599,
    monthlyEquivalent: 599,
    durationDays: 365,
    trialDays: 14,
    maxStaff: 100,
    maxOrdersMonthly: 'unlimited',
    features: { ...DEFAULT_FEATURES },
    productTypes: { ...DEFAULT_PRODUCT_TYPES },
    highlights: ['حتى 100 مستخدم وطلبات غير محدودة', 'إدارة متعددة الفروع وأولوية دعم قصوى'],
    isActive: true,
    isSystemDefault: true
  }
];

export const DEFAULT_GLOBAL_SETTINGS: GlobalPlatformSettings = {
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
  defaultFeatures: { ...DEFAULT_FEATURES },
  defaultProductTypes: { ...DEFAULT_PRODUCT_TYPES }
};

// ==========================================
// 1. REAL RUNTIME API TELEMETRY & ERROR LOG
// ==========================================

interface EndpointAgg {
  count: number;
  errors: number;
  totalMs: number;
}

const latencyWindow: number[] = [];
const recentHourTimestamps: number[] = [];
const endpointStats = new Map<string, EndpointAgg>();
let totalApiRequests = 0;
let success2xxCount = 0;
let client4xxCount = 0;
let server5xxCount = 0;
let slowRequestsCount = 0;

function normalizeRouteKey(rawPath: string): string {
  const clean = rawPath.split('?')[0] || '/';
  return clean
    .replace(/\/[a-f0-9]{16,}/gi, '/:id')
    .replace(/\/(shop|admin|usr|tkt|inv|err|trk)_[A-Za-z0-9_-]+/g, '/:id')
    .replace(/\/(shop|admin|usr|tkt|inv|err)-[A-Za-z0-9_-]+/g, '/:id')
    .replace(/\/\d{3,}/g, '/:num');
}

function classifyModuleFromRoute(route: string): string {
  if (route.startsWith('/api/admin')) return 'الإدارة العليا (Super Admin)';
  if (route.startsWith('/api/workshops')) return 'مصادقة وإدارة الورش';
  if (route.startsWith('/api/assistant')) return 'المساعد الذكي';
  if (route.startsWith('/api/tracking') || route.startsWith('/api/public')) return 'تتبع الطلبات العام';
  if (route.startsWith('/api/whatsapp')) return 'إشعارات واتساب';
  return 'النظام الأساسي';
}

export function readSystemErrors(): SystemErrorRecord[] {
  ensureDataDir();
  return store.readArray<SystemErrorRecord>(ERRORS_FILE);
}

export function recordSystemError(params: {
  module?: string;
  endpoint: string;
  method: string;
  statusCode: number;
  errorType: string;
  severity?: SystemErrorSeverity;
  message: string;
  affectedScope?: string;
}): void {
  try {
    ensureDataDir();
    const nowIso = new Date().toISOString();
    const normRoute = normalizeRouteKey(params.endpoint);
    const sig = `${params.method.toUpperCase()}:${normRoute}:${params.statusCode}:${params.errorType}`;
    const existing = store.readArray<SystemErrorRecord>(ERRORS_FILE);
    const idx = existing.findIndex((e) => e.signature === sig && e.status !== 'resolved');

    const severity: SystemErrorSeverity =
      params.severity ||
      (params.statusCode >= 500
        ? 'critical'
        : params.statusCode === 429
        ? 'medium'
        : params.statusCode >= 400
        ? 'low'
        : 'medium');

    if (idx !== -1) {
      existing[idx] = {
        ...existing[idx],
        lastSeenAt: nowIso,
        occurrences: existing[idx].occurrences + 1,
        message: sanitizeText(params.message, 280) || existing[idx].message
      };
    } else {
      const rec: SystemErrorRecord = {
        id: `err-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`,
        signature: sig,
        timestamp: nowIso,
        lastSeenAt: nowIso,
        module: sanitizeText(params.module || classifyModuleFromRoute(normRoute), 80),
        endpoint: sanitizeText(normRoute, 140),
        method: sanitizeText(params.method.toUpperCase(), 12),
        statusCode: Number(params.statusCode) || 500,
        errorType: sanitizeText(params.errorType, 64) || 'API_ERROR',
        severity,
        message: sanitizeText(params.message, 280) || 'خطأ غير محدد في استجابة الخادم',
        occurrences: 1,
        affectedScope: sanitizeText(params.affectedScope || 'طلب واجهة برمجية', 100),
        status: 'open'
      };
      existing.unshift(rec);
    }

    if (existing.length > 300) {
      existing.length = 300;
    }
    store.writeAsyncQueued(ERRORS_FILE, existing);
  } catch {
    // Telemetry must never break live requests
  }
}

export function updateSystemErrorStatus(
  errorId: string,
  status: SystemErrorStatus,
  actor: string,
  resolutionNote?: string
): SystemErrorRecord | null {
  ensureDataDir();
  const list = store.readArray<SystemErrorRecord>(ERRORS_FILE);
  const idx = list.findIndex((e) => e.id === errorId);
  if (idx === -1) return null;
  const nowIso = new Date().toISOString();
  list[idx] = {
    ...list[idx],
    status,
    resolutionNote: typeof resolutionNote === 'string' ? sanitizeText(resolutionNote, 300) : list[idx].resolutionNote,
    ...(status === 'resolved'
      ? { resolvedBy: sanitizeText(actor, 80), resolvedAt: nowIso }
      : { resolvedBy: undefined, resolvedAt: undefined })
  };
  store.writeSync(ERRORS_FILE, list);
  return list[idx];
}

export function createTelemetryMiddleware() {
  return (req: Request, res: Response, next: NextFunction) => {
    if (!req.path.startsWith('/api/')) {
      return next();
    }
    const startHr = process.hrtime.bigint();
    let capturedErrorMsg = '';
    const origJson = res.json.bind(res);
    res.json = ((body: unknown) => {
      if (body && typeof body === 'object' && 'error' in (body as Record<string, unknown>)) {
        const errField = (body as Record<string, unknown>).error;
        if (typeof errField === 'string') {
          capturedErrorMsg = errField;
        }
      }
      return origJson(body);
    }) as Response['json'];

    res.on('finish', () => {
      const durationMs = Number(process.hrtime.bigint() - startHr) / 1_000_000;
      const status = res.statusCode;
      totalApiRequests += 1;
      if (status >= 200 && status < 300) success2xxCount += 1;
      else if (status >= 400 && status < 500) client4xxCount += 1;
      else if (status >= 500) server5xxCount += 1;
      if (durationMs >= 800) slowRequestsCount += 1;

      latencyWindow.push(durationMs);
      if (latencyWindow.length > 500) latencyWindow.shift();

      const now = Date.now();
      recentHourTimestamps.push(now);
      const hourCutoff = now - 60 * 60 * 1000;
      while (recentHourTimestamps.length > 0 && recentHourTimestamps[0] < hourCutoff) {
        recentHourTimestamps.shift();
      }

      const routeKey = `${req.method.toUpperCase()} ${normalizeRouteKey(req.path)}`;
      const agg = endpointStats.get(routeKey) || { count: 0, errors: 0, totalMs: 0 };
      agg.count += 1;
      if (status >= 400) agg.errors += 1;
      agg.totalMs += durationMs;
      if (endpointStats.size < 200 || endpointStats.has(routeKey)) {
        endpointStats.set(routeKey, agg);
      }

      // Record genuine server 5xx, rate-limit 429, or admin/workshop 403/400 anomalies
      if (status >= 500 || status === 429 || (status === 403 && req.path.startsWith('/api/'))) {
        recordSystemError({
          endpoint: req.path,
          method: req.method,
          statusCode: status,
          errorType:
            status >= 500
              ? 'SERVER_5XX'
              : status === 429
              ? 'RATE_LIMIT_429'
              : 'FORBIDDEN_403',
          severity: status >= 500 ? 'critical' : status === 429 ? 'medium' : 'low',
          message: capturedErrorMsg || `استجابة HTTP ${status} على المسار ${normalizeRouteKey(req.path)}`,
          affectedScope: req.path.startsWith('/api/admin')
            ? 'لوحة الإدارة العليا'
            : req.path.startsWith('/api/workshops')
            ? 'بوابة الورش'
            : 'واجهة النظام'
        });
      }
    });

    next();
  };
}

export function getMonitoringSnapshot(): SystemMonitoringSnapshot {
  ensureDataDir();
  const mem = process.memoryUsage();
  const sortedLat = [...latencyWindow].sort((a, b) => a - b);
  const avgLatencyMs =
    sortedLat.length > 0
      ? Math.round((sortedLat.reduce((s, v) => s + v, 0) / sortedLat.length) * 10) / 10
      : 0;
  const p95Idx = sortedLat.length > 0 ? Math.min(sortedLat.length - 1, Math.floor(sortedLat.length * 0.95)) : 0;
  const p95LatencyMs = sortedLat.length > 0 ? Math.round(sortedLat[p95Idx] * 10) / 10 : 0;

  const now = Date.now();
  const hourCutoff = now - 60 * 60 * 1000;
  while (recentHourTimestamps.length > 0 && recentHourTimestamps[0] < hourCutoff) {
    recentHourTimestamps.shift();
  }

  const errorRatePct =
    totalApiRequests > 0
      ? Math.round(((server5xxCount + client4xxCount) / totalApiRequests) * 1000) / 10
      : 0;

  const topEndpoints = Array.from(endpointStats.entries())
    .map(([route, agg]) => ({
      route,
      count: agg.count,
      errors: agg.errors,
      avgMs: agg.count > 0 ? Math.round((agg.totalMs / agg.count) * 10) / 10 : 0
    }))
    .sort((a, b) => b.count - a.count)
    .slice(0, 12);

  const trackedFiles = [
    'admin-shops.json',
    'workshop-users.json',
    'admin-accounts.json',
    'admin-audit-logs.json',
    'platform-plans.json',
    'finance-ledger.json',
    'support-tickets.json',
    'platform-settings.json',
    'system-errors.json'
  ];

  let dataDirWritable = false;
  try {
    fs.accessSync(DATA_DIR, fs.constants.W_OK | fs.constants.R_OK);
    dataDirWritable = true;
  } catch {
    dataDirWritable = false;
  }

  const storageFiles = trackedFiles.map((name) => {
    const full = path.join(DATA_DIR, name);
    try {
      const st = fs.statSync(full);
      return { name, sizeKb: Math.round((st.size / 1024) * 10) / 10, exists: true };
    } catch {
      return { name, sizeKb: 0, exists: false };
    }
  });

  const hasFirebaseConfig = fs.existsSync(path.resolve(process.cwd(), 'firebase-applet-config.json'));
  const hasAiKey = Boolean(
    (process.env.GEMINI_API_KEY && process.env.GEMINI_API_KEY !== 'MY_GEMINI_API_KEY') ||
      process.env.OPENROUTER_API_KEY
  );
  const globalSettings = readGlobalPlatformSettings();

  const services: SystemMonitoringSnapshot['services'] = [
    {
      id: 'api-core',
      name: 'خادم واجهات API الرئيسي',
      status: server5xxCount > 10 ? 'degraded' : 'operational',
      detail: `يعمل منذ ${Math.floor(process.uptime() / 60)} دقيقة — متوسط الاستجابة ${avgLatencyMs}ms`,
      measuredValue: `${totalApiRequests} طلب`
    },
    {
      id: 'local-store',
      name: 'تخزين الخادم المحلي (.data)',
      status: dataDirWritable ? 'operational' : 'degraded',
      detail: dataDirWritable ? 'القراءة والكتابة الذرية تعمل بنجاح' : 'تعذر التحقق من صلاحية الكتابة',
      measuredValue: `${storageFiles.filter((f) => f.exists).length} ملف نشط`
    },
    {
      id: 'firestore-sync',
      name: 'تهيئة المزامنة السحابية (Firestore)',
      status: hasFirebaseConfig ? 'operational' : 'unconfigured',
      detail: hasFirebaseConfig ? 'ملف إعدادات Firestore متاح وجاهز للمزامنة من الواجهة' : 'ملف التهيئة غير موجود',
      measuredValue: hasFirebaseConfig ? 'مهيأ' : 'غير مهيأ'
    },
    {
      id: 'ai-service',
      name: 'محرك المساعد الذكي للخياطين',
      status: !globalSettings.aiAssistantEnabled
        ? 'degraded'
        : hasAiKey
        ? 'operational'
        : 'unconfigured',
      detail: !globalSettings.aiAssistantEnabled
        ? 'معطّل مؤقتاً من إعدادات المنصة المركزية'
        : hasAiKey
        ? 'مفتاح الخدمة متوفر على الخادم بشكل آمن'
        : 'لم يتم ضبط مفتاح AI في إعدادات الأسرار بعد',
      measuredValue: globalSettings.aiAssistantEnabled ? 'مفعّل' : 'موقوف'
    }
  ];

  return {
    capturedAt: new Date().toISOString(),
    uptimeSeconds: Math.floor(process.uptime()),
    nodeVersion: process.version,
    environment: process.env.NODE_ENV === 'production' ? 'production' : 'development',
    memory: {
      rssMb: Math.round((mem.rss / 1024 / 1024) * 10) / 10,
      heapUsedMb: Math.round((mem.heapUsed / 1024 / 1024) * 10) / 10,
      heapTotalMb: Math.round((mem.heapTotal / 1024 / 1024) * 10) / 10
    },
    apiMetrics: {
      totalRequests: totalApiRequests,
      success2xx: success2xxCount,
      client4xx: client4xxCount,
      server5xx: server5xxCount,
      avgLatencyMs,
      p95LatencyMs,
      slowRequestsCount,
      requestsLastHour: recentHourTimestamps.length,
      errorRatePct,
      topEndpoints
    },
    services,
    storageFiles,
    errors: readSystemErrors().slice(0, 120)
  };
}

// ==========================================
// 2. DYNAMIC SUBSCRIPTION PLANS CATALOG
// ==========================================

export function readPlatformPlans(): PlatformPlanConfig[] {
  ensureDataDir();
  const stored = store.readArray<PlatformPlanConfig>(PLANS_FILE);
  if (stored.length === 0) {
    const seeded = DEFAULT_PLATFORM_PLANS.map((p) => ({
      ...p,
      features: { ...p.features },
      productTypes: { ...p.productTypes },
      highlights: [...p.highlights],
      updatedAt: new Date().toISOString()
    }));
    store.writeSync(PLANS_FILE, seeded);
    return seeded;
  }
  return stored;
}

export function savePlatformPlans(plans: PlatformPlanConfig[]): void {
  ensureDataDir();
  store.writeSync(PLANS_FILE, plans);
}

export function upsertPlatformPlan(
  input: Partial<PlatformPlanConfig> & { id?: string; name: string },
  isCreate: boolean
): { ok: true; plan: PlatformPlanConfig } | { ok: false; error: string } {
  const plans = readPlatformPlans();
  const cleanName = sanitizeText(input.name, 80);
  if (!cleanName) return { ok: false, error: 'يرجى إدخال اسم الباقة.' };

  const rawId = sanitizeText(input.id || '', 40)
    .toLowerCase()
    .replace(/[^a-z0-9_-]/g, '');
  const planId = rawId || `plan_${Date.now()}`;

  const existingIdx = plans.findIndex((p) => p.id === planId);
  if (isCreate && existingIdx !== -1) {
    return { ok: false, error: 'معرف الباقة موجود مسبقاً. اختر معرفاً مختلفاً.' };
  }
  if (!isCreate && existingIdx === -1) {
    return { ok: false, error: 'الباقة المطلوبة غير موجودة.' };
  }

  const prev = existingIdx !== -1 ? plans[existingIdx] : undefined;
  const durationDays = Math.max(1, Math.min(3650, Math.round(Number(input.durationDays ?? prev?.durationDays ?? 30))));
  const trialDays = Math.max(0, Math.min(90, Math.round(Number(input.trialDays ?? prev?.trialDays ?? 14))));
  const price = Math.max(0, Math.round(Number(input.price ?? prev?.price ?? 0) * 100) / 100);
  const monthlyEquivalent =
    durationDays >= 30 ? Math.round((price / (durationDays / 30)) * 100) / 100 : price;
  const maxStaff = Math.max(1, Math.min(500, Math.round(Number(input.maxStaff ?? prev?.maxStaff ?? 5))));
  const rawMaxOrders = input.maxOrdersMonthly ?? prev?.maxOrdersMonthly ?? 500;
  const maxOrdersMonthly: number | 'unlimited' =
    rawMaxOrders === 'unlimited' ? 'unlimited' : Math.max(10, Math.round(Number(rawMaxOrders) || 500));

  const features: ShopFeatures = {
    fabricCalculator: Boolean(input.features?.fabricCalculator ?? prev?.features?.fabricCalculator ?? true),
    tailorGuide: Boolean(input.features?.tailorGuide ?? prev?.features?.tailorGuide ?? true),
    thobeCustomizer: Boolean(input.features?.thobeCustomizer ?? prev?.features?.thobeCustomizer ?? true),
    whatsappAlerts: Boolean(input.features?.whatsappAlerts ?? prev?.features?.whatsappAlerts ?? true),
    dataExport: Boolean(input.features?.dataExport ?? prev?.features?.dataExport ?? true),
    staffManagement: Boolean(input.features?.staffManagement ?? prev?.features?.staffManagement ?? true)
  };

  const productTypes: ShopProductTypes = {
    thobe: Boolean(input.productTypes?.thobe ?? prev?.productTypes?.thobe ?? true),
    yalak: Boolean(input.productTypes?.yalak ?? prev?.productTypes?.yalak ?? true),
    shirt: Boolean(input.productTypes?.shirt ?? prev?.productTypes?.shirt ?? true),
    pants: Boolean(input.productTypes?.pants ?? prev?.productTypes?.pants ?? true),
    suit: Boolean(input.productTypes?.suit ?? prev?.productTypes?.suit ?? true)
  };
  if (!Object.values(productTypes).some(Boolean)) {
    productTypes.thobe = true;
  }

  const highlights = Array.isArray(input.highlights)
    ? input.highlights.map((h) => sanitizeText(h, 120)).filter(Boolean).slice(0, 8)
    : prev?.highlights || [];

  const nextPlan: PlatformPlanConfig = {
    id: planId,
    name: cleanName,
    description: sanitizeText(input.description ?? prev?.description ?? '', 240),
    price,
    monthlyEquivalent,
    durationDays,
    trialDays,
    maxStaff,
    maxOrdersMonthly,
    features,
    productTypes,
    highlights,
    isActive: typeof input.isActive === 'boolean' ? input.isActive : prev?.isActive ?? true,
    isSystemDefault: prev?.isSystemDefault ?? false,
    updatedAt: new Date().toISOString()
  };

  if (existingIdx !== -1) {
    plans[existingIdx] = nextPlan;
  } else {
    plans.push(nextPlan);
  }
  savePlatformPlans(plans);
  return { ok: true, plan: nextPlan };
}

// ==========================================
// 3. SUPPORT CENTER (TICKETS + INTERNAL NOTES)
// ==========================================

const VALID_TICKET_CATEGORIES: SupportTicketCategory[] = [
  'subscription',
  'technical',
  'measurements',
  'inventory',
  'billing',
  'other'
];
const VALID_TICKET_PRIORITIES: SupportTicketPriority[] = ['urgent', 'high', 'medium', 'low'];
const VALID_TICKET_STATUSES: SupportTicketStatus[] = ['open', 'in_progress', 'waiting_shop', 'resolved', 'closed'];

export function readSupportTickets(): SupportTicket[] {
  ensureDataDir();
  return store.readArray<SupportTicket>(TICKETS_FILE);
}

export function createSupportTicket(input: {
  workshopId: string;
  workshopName: string;
  subject: string;
  description: string;
  category?: string;
  priority?: string;
  assignedAdminId?: string;
  assignedAdminName?: string;
  createdBy: string;
}): { ok: true; ticket: SupportTicket } | { ok: false; error: string } {
  const cleanSubject = sanitizeText(input.subject, 160);
  const cleanWorkshopId = sanitizeText(input.workshopId, 80);
  if (!cleanWorkshopId) return { ok: false, error: 'يرجى تحديد الورشة المرتبطة بطلب الدعم.' };
  if (!cleanSubject) return { ok: false, error: 'يرجى إدخال عنوان واضح لمشكلة الدعم.' };

  const tickets = readSupportTickets();
  const nextNumber = 1001 + tickets.length;
  const nowIso = new Date().toISOString();
  const category = VALID_TICKET_CATEGORIES.includes(input.category as SupportTicketCategory)
    ? (input.category as SupportTicketCategory)
    : 'technical';
  const priority = VALID_TICKET_PRIORITIES.includes(input.priority as SupportTicketPriority)
    ? (input.priority as SupportTicketPriority)
    : 'medium';

  const ticket: SupportTicket = {
    id: `tkt-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`,
    ticketNumber: `SUP-${nextNumber}`,
    workshopId: cleanWorkshopId,
    workshopName: sanitizeText(input.workshopName, 120) || cleanWorkshopId,
    subject: cleanSubject,
    description: sanitizeText(input.description, 1500),
    category,
    priority,
    status: 'open',
    assignedAdminId: sanitizeText(input.assignedAdminId || '', 80) || undefined,
    assignedAdminName: sanitizeText(input.assignedAdminName || '', 80) || undefined,
    createdBy: sanitizeText(input.createdBy, 80) || 'الإدارة',
    createdAt: nowIso,
    updatedAt: nowIso,
    replies: []
  };

  tickets.unshift(ticket);
  store.writeSync(TICKETS_FILE, tickets);
  return { ok: true, ticket };
}

export function updateSupportTicket(
  ticketId: string,
  patch: {
    status?: string;
    priority?: string;
    category?: string;
    assignedAdminId?: string;
    assignedAdminName?: string;
  }
): SupportTicket | null {
  const tickets = readSupportTickets();
  const idx = tickets.findIndex((t) => t.id === ticketId);
  if (idx === -1) return null;

  const cur = tickets[idx];
  const nowIso = new Date().toISOString();
  const nextStatus = VALID_TICKET_STATUSES.includes(patch.status as SupportTicketStatus)
    ? (patch.status as SupportTicketStatus)
    : cur.status;
  const nextPriority = VALID_TICKET_PRIORITIES.includes(patch.priority as SupportTicketPriority)
    ? (patch.priority as SupportTicketPriority)
    : cur.priority;
  const nextCategory = VALID_TICKET_CATEGORIES.includes(patch.category as SupportTicketCategory)
    ? (patch.category as SupportTicketCategory)
    : cur.category;

  const closedAt =
    nextStatus === 'closed' || nextStatus === 'resolved'
      ? cur.closedAt || nowIso
      : undefined;

  tickets[idx] = {
    ...cur,
    status: nextStatus,
    priority: nextPriority,
    category: nextCategory,
    assignedAdminId:
      patch.assignedAdminId !== undefined
        ? sanitizeText(patch.assignedAdminId, 80) || undefined
        : cur.assignedAdminId,
    assignedAdminName:
      patch.assignedAdminName !== undefined
        ? sanitizeText(patch.assignedAdminName, 80) || undefined
        : cur.assignedAdminName,
    updatedAt: nowIso,
    closedAt
  };
  store.writeSync(TICKETS_FILE, tickets);
  return tickets[idx];
}

export function addSupportTicketReply(
  ticketId: string,
  reply: {
    authorId: string;
    authorName: string;
    authorRole: string;
    message: string;
    isInternalNote: boolean;
  }
): { ok: true; ticket: SupportTicket; reply: SupportTicketReply } | { ok: false; error: string } {
  const cleanMessage = sanitizeText(reply.message, 1500);
  if (!cleanMessage) return { ok: false, error: 'نص الرد أو الملاحظة فارغ.' };

  const tickets = readSupportTickets();
  const idx = tickets.findIndex((t) => t.id === ticketId);
  if (idx === -1) return { ok: false, error: 'تذكرة الدعم غير موجودة.' };

  const nowIso = new Date().toISOString();
  const entry: SupportTicketReply = {
    id: `rep-${Date.now()}-${crypto.randomBytes(2).toString('hex')}`,
    authorId: sanitizeText(reply.authorId, 80),
    authorName: sanitizeText(reply.authorName, 80) || 'مشرف الإدارة',
    authorRole: sanitizeText(reply.authorRole, 30),
    message: cleanMessage,
    isInternalNote: Boolean(reply.isInternalNote),
    createdAt: nowIso
  };

  tickets[idx] = {
    ...tickets[idx],
    updatedAt: nowIso,
    replies: [...(tickets[idx].replies || []), entry]
  };
  store.writeSync(TICKETS_FILE, tickets);
  return { ok: true, ticket: tickets[idx], reply: entry };
}

// ==========================================
// 4. FINANCIAL LEDGER & REVENUE CONTROL
// ==========================================

const VALID_FINANCE_TYPES: FinanceEntryType[] = [
  'subscription',
  'renewal',
  'upgrade',
  'discount',
  'refund',
  'manual_invoice'
];
const VALID_FINANCE_STATUSES: FinancePaymentStatus[] = ['confirmed', 'pending', 'expected', 'cancelled'];
const VALID_PAYMENT_METHODS: FinanceLedgerEntry['paymentMethod'][] = [
  'bank_transfer',
  'mada',
  'cash',
  'stc_pay',
  'manual'
];

export function readFinanceLedger(): FinanceLedgerEntry[] {
  ensureDataDir();
  return store.readArray<FinanceLedgerEntry>(FINANCE_FILE);
}

export function createFinanceLedgerEntry(input: {
  workshopId: string;
  workshopName: string;
  planId: string;
  planName: string;
  type?: string;
  paymentStatus?: string;
  grossAmount: number;
  discountAmount?: number;
  paymentMethod?: string;
  periodLabel?: string;
  recordedBy: string;
  reason: string;
  referenceCode?: string;
}): { ok: true; entry: FinanceLedgerEntry } | { ok: false; error: string } {
  const cleanShopId = sanitizeText(input.workshopId, 80);
  if (!cleanShopId) return { ok: false, error: 'يرجى اختيار الورشة المرتبطة بالعملية المالية.' };

  const gross = Math.max(0, Math.round((Number(input.grossAmount) || 0) * 100) / 100);
  const discount = Math.max(0, Math.min(gross, Math.round((Number(input.discountAmount) || 0) * 100) / 100));
  const net = Math.max(0, Math.round((gross - discount) * 100) / 100);

  const ledger = readFinanceLedger();
  const nowIso = new Date().toISOString();
  const type = VALID_FINANCE_TYPES.includes(input.type as FinanceEntryType)
    ? (input.type as FinanceEntryType)
    : 'subscription';
  const paymentStatus = VALID_FINANCE_STATUSES.includes(input.paymentStatus as FinancePaymentStatus)
    ? (input.paymentStatus as FinancePaymentStatus)
    : 'confirmed';
  const paymentMethod = VALID_PAYMENT_METHODS.includes(input.paymentMethod as FinanceLedgerEntry['paymentMethod'])
    ? (input.paymentMethod as FinanceLedgerEntry['paymentMethod'])
    : 'bank_transfer';

  const entry: FinanceLedgerEntry = {
    id: `fin-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`,
    invoiceNumber: `GHZ-${new Date().getFullYear()}-${String(1001 + ledger.length).padStart(4, '0')}`,
    workshopId: cleanShopId,
    workshopName: sanitizeText(input.workshopName, 120) || cleanShopId,
    planId: sanitizeText(input.planId, 40) || 'monthly',
    planName: sanitizeText(input.planName, 80) || 'اشتراك منصة غُرزة',
    type,
    paymentStatus,
    grossAmount: gross,
    discountAmount: discount,
    netAmount: net,
    paymentMethod,
    periodLabel: sanitizeText(input.periodLabel || nowIso.slice(0, 7), 40),
    recordedAt: nowIso,
    confirmedAt: paymentStatus === 'confirmed' ? nowIso : undefined,
    recordedBy: sanitizeText(input.recordedBy, 80) || 'الإدارة',
    reason: sanitizeText(input.reason, 240) || 'تسجيل عملية اشتراك',
    referenceCode: sanitizeText(input.referenceCode || '', 80) || undefined
  };

  ledger.unshift(entry);
  store.writeSync(FINANCE_FILE, ledger);
  return { ok: true, entry };
}

export function updateFinanceLedgerEntryStatus(
  entryId: string,
  paymentStatus: FinancePaymentStatus,
  referenceCode?: string
): FinanceLedgerEntry | null {
  if (!VALID_FINANCE_STATUSES.includes(paymentStatus)) return null;
  const ledger = readFinanceLedger();
  const idx = ledger.findIndex((e) => e.id === entryId);
  if (idx === -1) return null;
  const nowIso = new Date().toISOString();
  ledger[idx] = {
    ...ledger[idx],
    paymentStatus,
    confirmedAt: paymentStatus === 'confirmed' ? ledger[idx].confirmedAt || nowIso : ledger[idx].confirmedAt,
    referenceCode:
      referenceCode !== undefined ? sanitizeText(referenceCode, 80) || undefined : ledger[idx].referenceCode
  };
  store.writeSync(FINANCE_FILE, ledger);
  return ledger[idx];
}

// ==========================================
// 5. GLOBAL PLATFORM SETTINGS (RUNTIME REAL)
// ==========================================

export function readGlobalPlatformSettings(): GlobalPlatformSettings {
  ensureDataDir();
  const raw = store.readObject<Record<string, unknown>>(SETTINGS_FILE, {});
  return {
    ...DEFAULT_GLOBAL_SETTINGS,
    ...raw,
    defaultFeatures: {
      ...DEFAULT_GLOBAL_SETTINGS.defaultFeatures,
      ...((raw.defaultFeatures as Partial<ShopFeatures>) || {})
    },
    defaultProductTypes: {
      ...DEFAULT_GLOBAL_SETTINGS.defaultProductTypes,
      ...((raw.defaultProductTypes as Partial<ShopProductTypes>) || {})
    }
  };
}

export function saveGlobalPlatformSettings(
  patch: Partial<GlobalPlatformSettings>,
  actor: string
): GlobalPlatformSettings {
  ensureDataDir();
  const cur = readGlobalPlatformSettings();
  const nextProductTypes: ShopProductTypes = {
    thobe: Boolean(patch.defaultProductTypes?.thobe ?? cur.defaultProductTypes.thobe),
    yalak: Boolean(patch.defaultProductTypes?.yalak ?? cur.defaultProductTypes.yalak),
    shirt: Boolean(patch.defaultProductTypes?.shirt ?? cur.defaultProductTypes.shirt),
    pants: Boolean(patch.defaultProductTypes?.pants ?? cur.defaultProductTypes.pants),
    suit: Boolean(patch.defaultProductTypes?.suit ?? cur.defaultProductTypes.suit)
  };
  if (!Object.values(nextProductTypes).some(Boolean)) {
    nextProductTypes.thobe = true;
  }

  const next: GlobalPlatformSettings = {
    platformName: sanitizeText(patch.platformName ?? cur.platformName, 100) || DEFAULT_GLOBAL_SETTINGS.platformName,
    supportPhone: sanitizeText(patch.supportPhone ?? cur.supportPhone, 30),
    supportWhatsapp: sanitizeText(patch.supportWhatsapp ?? cur.supportWhatsapp, 30),
    supportEmail: sanitizeText(patch.supportEmail ?? cur.supportEmail, 100),
    allowPublicRegistration:
      typeof patch.allowPublicRegistration === 'boolean'
        ? patch.allowPublicRegistration
        : cur.allowPublicRegistration,
    defaultTrialDays: Math.max(
      1,
      Math.min(90, Math.round(Number(patch.defaultTrialDays ?? cur.defaultTrialDays) || 14))
    ),
    defaultPlanId: sanitizeText(patch.defaultPlanId ?? cur.defaultPlanId, 40) || 'trial',
    defaultCurrency: sanitizeText(patch.defaultCurrency ?? cur.defaultCurrency, 12) || 'ر.س',
    expiryWarningDays: Math.max(
      1,
      Math.min(60, Math.round(Number(patch.expiryWarningDays ?? cur.expiryWarningDays) || 10))
    ),
    errorRateAlertThresholdPct: Math.max(
      1,
      Math.min(50, Math.round(Number(patch.errorRateAlertThresholdPct ?? cur.errorRateAlertThresholdPct) || 5))
    ),
    aiAssistantEnabled:
      typeof patch.aiAssistantEnabled === 'boolean' ? patch.aiAssistantEnabled : cur.aiAssistantEnabled,
    aiDemoHourlyLimit: Math.max(
      1,
      Math.min(100, Math.round(Number(patch.aiDemoHourlyLimit ?? cur.aiDemoHourlyLimit) || 5))
    ),
    defaultFeatures: {
      fabricCalculator: Boolean(patch.defaultFeatures?.fabricCalculator ?? cur.defaultFeatures.fabricCalculator),
      tailorGuide: Boolean(patch.defaultFeatures?.tailorGuide ?? cur.defaultFeatures.tailorGuide),
      thobeCustomizer: Boolean(patch.defaultFeatures?.thobeCustomizer ?? cur.defaultFeatures.thobeCustomizer),
      whatsappAlerts: Boolean(patch.defaultFeatures?.whatsappAlerts ?? cur.defaultFeatures.whatsappAlerts),
      dataExport: Boolean(patch.defaultFeatures?.dataExport ?? cur.defaultFeatures.dataExport),
      staffManagement: Boolean(patch.defaultFeatures?.staffManagement ?? cur.defaultFeatures.staffManagement)
    },
    defaultProductTypes: nextProductTypes,
    updatedAt: new Date().toISOString(),
    updatedBy: sanitizeText(actor, 80)
  };
  store.writeSync(SETTINGS_FILE, next);
  return next;
}

// ==========================================
// 6. ALERT TRIAGE STATE (OPEN / ACK / RESOLVED)
// ==========================================

export function readAlertTriageMap(): Record<string, AlertTriageRecord> {
  ensureDataDir();
  return store.readObject<Record<string, AlertTriageRecord>>(ALERT_TRIAGE_FILE, {});
}

export function upsertAlertTriage(
  alertId: string,
  status: AlertTriageStatus,
  actor: string,
  note?: string
): AlertTriageRecord {
  ensureDataDir();
  const cleanId = sanitizeText(alertId, 120);
  const map = readAlertTriageMap();
  const record: AlertTriageRecord = {
    alertId: cleanId,
    status,
    updatedAt: new Date().toISOString(),
    updatedBy: sanitizeText(actor, 80),
    note: typeof note === 'string' ? sanitizeText(note, 240) : map[cleanId]?.note
  };
  map[cleanId] = record;
  store.writeSync(ALERT_TRIAGE_FILE, map);
  return record;
}
