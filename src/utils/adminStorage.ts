import { TailorShop, SubscriptionPlanId, ShopFeatures, ShopProductTypes, PlatformAnnouncement, AdminActionLog, AdminRole, WorkshopType } from '../types';
import {
  getShopProfile,
  saveShopProfile,
  DEFAULT_SHOP,
  purgeAllShopsAndAccounts,
  setRegisteredAccounts,
  getRegisteredAccounts,
  updateWorkshopUserOnServer,
  fetchAdminVaultFromServer,
  restoreAdminVaultOnServer,
  VaultUserRecord
} from './authStorage';
import { clearAllWorkshopOrdersAndClients, getStoredOrders, saveStoredOrders, getStoredClients, saveStoredClients, getStoredFabrics, saveStoredFabrics } from './storage';
import {
  getVerifiedAdminSession, createAdminSession, clearAdminSession,
  isOfflineAdminSessionActive, setOfflineVerifiedAdminSession,
  assertAdminPermission, hasAdminPermission, getAdminAccounts, ROLE_DEFAULT_PERMISSIONS
} from './rbacSecurity';
import { generateSecureId } from './cryptoSecurity';
import { cacheWorkshopOfflineVerifier, coalescedCachedGet, fetchWithTimeout, invalidateCachedGet } from './offlineAuth';
import { getAdminBearerToken, getPreferredAuthHeader } from './sessionTokens';
import {
  DEFAULT_SHOP_PRODUCT_TYPES,
  formatEnabledProductTypesSummary,
  hasAtLeastOneProductType,
  sanitizeProductTypesInput
} from './productTypes';
import { STRESS_TEST_SHOP } from './stressWorkshopMeta';

const ADMIN_SHOPS_KEY = 'tailor_admin_shops_list';
const ADMIN_AUTH_KEY = 'tailor_admin_session_auth';
const ADMIN_ACTION_LOGS_KEY = 'tailor_admin_action_logs';
const PLATFORM_ANNOUNCEMENT_KEY = 'tailor_platform_announcement';

export const DEFAULT_SHOP_FEATURES: ShopFeatures = {
  fabricCalculator: true,
  tailorGuide: true,
  thobeCustomizer: true,
  whatsappAlerts: true,
  dataExport: true,
  staffManagement: true
};

export const DEMO_TEN_SHOPS: TailorShop[] = [
  {
    id: 'shop-demo-1',
    name: 'مشغل الوسام الملكي للخياطة الرجالية',
    ownerName: 'فهد بن عبد العزيز السديري',
    username: 'alwessam',
    subscriptionPeriod: 'yearly',
    planName: 'باقة الفروع والمصانع',
    planDurationDays: 365,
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
    subscriptionStartDate: new Date().toISOString().slice(0, 10),
    subscriptionEndDate: new Date(Date.now() + 365 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10),
    isTrial: false,
    autoRenew: true,
    isActive: true,
    featuresEnabled: { ...DEFAULT_SHOP_FEATURES },
    availableProductTypes: { thobe: true, yalak: true, shirt: true, pants: true, suit: true },
    adminNotes: 'مشغل تجريبي ثابت بـ 3 فروع في الرياض، يتعامل بأقمشة شكيب وتويوبو وسميراميس مع تفصيل VIP.'
  },
  {
    id: 'shop-demo-2',
    name: 'دار التميز الراقية لتفصيل الأثواب والمشالح',
    ownerName: 'فهد بن خالد الغامدي',
    username: 'dar_alreem',
    subscriptionPeriod: 'semi-annual',
    planName: 'الباقة الذهبية (المشاغل المتميزة)',
    planDurationDays: 180,
    tagline: 'إبداع التفصيل العصري بأصالة الثوب السعودي والذوق الرفيع',
    commercialReg: '4030291823',
    taxNumber: '300481920300003',
    city: 'جدة',
    address: 'حي الروضة - شارع التحلية - سنتر الأناقة',
    phone: '0503344556',
    whatsapp: '0503344556',
    workshopType: 'thobe',
    businessType: 'thobe',
    planId: 'pro',
    subscriptionStartDate: '2026-06-01',
    subscriptionEndDate: '2026-12-31',
    isTrial: false,
    autoRenew: true,
    isActive: true,
    adminNotes: 'متخصص في تفصيل الأثواب الملكية وأثواب المناسبات، ويستخدم أقمشة تويوبو وسميراميس اليابانية.'
  },
  {
    id: 'shop-demo-3',
    name: 'مشغل النخبة للبدلات والتفصيل الرسمي',
    ownerName: 'م. طارق بن سليمان العبدالله',
    username: 'elitesuits',
    subscriptionPeriod: 'quarterly',
    planName: 'الباقة الذهبية (المشاغل المتميزة)',
    planDurationDays: 90,
    tagline: 'البدلات الإيطالية والقصات العصرية لرجال الأعمال',
    commercialReg: '2051394821',
    taxNumber: '300582910200003',
    city: 'الخبر',
    address: 'حي الحزام الذهبي - شارع الأمير فيصل بن فهد',
    phone: '0567788990',
    whatsapp: '0567788990',
    workshopType: 'thobe',
    businessType: 'suit',
    planId: 'pro',
    subscriptionStartDate: '2026-08-01',
    subscriptionEndDate: '2026-11-30',
    isTrial: false,
    autoRenew: true,
    isActive: true,
    adminNotes: 'تفصيل بدل رجالية رسمية وإدارية وأطقم سفاري مع قياسات دقيقة وصوف ميرينو إيطالي.'
  },
  {
    id: 'shop-demo-4',
    name: 'مشغل الدار المكية للثياب الفاخرة',
    ownerName: 'حمد بن ناصر القرشي',
    username: 'laylati_fashion',
    subscriptionPeriod: 'yearly',
    planName: 'باقة الفروع والمصانع',
    planDurationDays: 365,
    tagline: 'أناقة التفاصيل ودقة الخياطة السعودية الأصيلة',
    commercialReg: '4031928374',
    taxNumber: '300293847500003',
    city: 'مكة المكرمة',
    address: 'حي العوالي - الشارع العام بجوار برج التجارة',
    phone: '0542233445',
    whatsapp: '0542233445',
    workshopType: 'thobe',
    businessType: 'thobe',
    planId: 'enterprise',
    subscriptionStartDate: '2026-02-10',
    subscriptionEndDate: '2027-02-10',
    isTrial: false,
    autoRenew: true,
    isActive: true,
    adminNotes: 'فريق عمل متكامل من أمهر الخياطين والقصاصين المتخصصين في الأثواب الرسمية والمناسبات.'
  },
  {
    id: 'shop-demo-5',
    name: 'خياطة الأصيل للثياب التراثية والخليجية',
    ownerName: 'الشيخ / صالح بن أحمد الجهني',
    username: 'alaseel_tailor',
    subscriptionPeriod: 'monthly',
    planName: 'الباقة الفضية',
    planDurationDays: 30,
    tagline: 'أصالة الخياطة المدنية ودقة الياقات المشغولة يدوياً',
    commercialReg: '4650192834',
    taxNumber: '300382910400003',
    city: 'المدينة المنورة',
    address: 'طريق سلطانة التجاري - مركز طيبة للخياطة',
    phone: '0531122334',
    whatsapp: '0531122334',
    workshopType: 'thobe',
    businessType: 'thobe',
    planId: 'basic',
    subscriptionStartDate: '2026-08-28',
    subscriptionEndDate: '2026-09-28',
    isTrial: false,
    autoRenew: false,
    isActive: true,
    adminNotes: 'تنبيه: الاشتراك ينتهي قريباً (خلال 4 أيام). تم إرسال إشعار تجديد تلقائي للمشترك.'
  },
  {
    id: 'shop-demo-6',
    name: 'مشغل سيف الشرق للأثواب الفاخرة',
    ownerName: 'إبراهيم بن سلمان الدوسري',
    username: 'sayidat_alsharq',
    subscriptionPeriod: 'yearly',
    planName: 'الباقة الذهبية (المشاغل المتميزة)',
    planDurationDays: 365,
    tagline: 'لمسات شرقية أنيقة بأفخر الأقمشة القطنية والصوفية',
    commercialReg: '2050482912',
    taxNumber: '300692837100003',
    city: 'الدمام',
    address: 'حي الشاطئ - شارع الأمير محمد بن فهد',
    phone: '0558899001',
    whatsapp: '0558899001',
    workshopType: 'thobe',
    businessType: 'thobe',
    planId: 'pro',
    subscriptionStartDate: '2026-04-01',
    subscriptionEndDate: '2027-04-01',
    isTrial: false,
    autoRenew: true,
    isActive: true,
    adminNotes: 'خط إنتاج للأثواب الرجالية الكلاسيكية وأقمشة الكتان والقطن الياباني، خدمة استلام وتسليم مخصصة.'
  },
  {
    id: 'shop-demo-7',
    name: 'خياطة الرداء الحديث الرجالي والشبابي',
    ownerName: 'منصور بن عبد الله التويجري',
    username: 'alredaa_modern',
    subscriptionPeriod: 'monthly',
    planName: 'الباقة الفضية',
    planDurationDays: 30,
    tagline: 'خياطة متقنة وسريعة بأسعار تنافسية',
    commercialReg: '1131928374',
    taxNumber: '300781928300003',
    city: 'بريدة',
    address: 'حي الصفراء - طريق الملك عبد العزيز',
    phone: '0507766554',
    whatsapp: '0507766554',
    workshopType: 'thobe',
    businessType: 'thobe',
    planId: 'basic',
    subscriptionStartDate: '2026-08-19',
    subscriptionEndDate: '2026-09-19',
    isTrial: false,
    autoRenew: false,
    isActive: true,
    adminNotes: 'حالة الاشتراك: منتهي الصلاحية منذ 5 أيام. متاح التمديد السريع أو إرسال رابط التجديد.'
  },
  {
    id: 'shop-demo-8',
    name: 'دار الأصالة الجنوبية للثياب والمشالح',
    ownerName: 'سعيد بن محمد القحطاني',
    username: 'harir_velvet',
    subscriptionPeriod: 'semi-annual',
    planName: 'الباقة الذهبية (المشاغل المتميزة)',
    planDurationDays: 180,
    tagline: 'سحر الجنوب وعبق التراث في إطلالة معاصرة',
    commercialReg: '5850192837',
    taxNumber: '300891827300003',
    city: 'أبها',
    address: 'حي الخالدية - طريق الملك عبد الله - مقابل حديقة الأندلس',
    phone: '0549988776',
    whatsapp: '0549988776',
    workshopType: 'thobe',
    businessType: 'thobe',
    planId: 'pro',
    subscriptionStartDate: '2026-05-15',
    subscriptionEndDate: '2026-11-15',
    isTrial: false,
    autoRenew: true,
    isActive: true,
    adminNotes: 'تفصيل أثواب المناسبات وأثواب عسيرية مطورة بأيدي خياطين مهرة وتطريز دقيق.'
  },
  {
    id: 'shop-demo-9',
    name: 'مشغل الجوهرة الشامل للخياطة والتطريز',
    ownerName: 'ماجد بن مسفر الثبيتي',
    username: 'aljawhara_all',
    subscriptionPeriod: 'yearly',
    planName: 'باقة الفروع والمصانع',
    planDurationDays: 365,
    tagline: 'الحل الشامل لجميع احتياجات التفصيل والزي الموحد',
    commercialReg: '4032192834',
    taxNumber: '300982716200003',
    city: 'الطائف',
    address: 'حي شهار - شارع الستين - مجمع الأعمال',
    phone: '0561133557',
    whatsapp: '0561133557',
    workshopType: 'thobe',
    businessType: 'all',
    planId: 'enterprise',
    subscriptionStartDate: '2026-01-01',
    subscriptionEndDate: '2027-01-01',
    isTrial: false,
    autoRenew: true,
    isActive: false,
    adminNotes: 'حساب معلق يدوياً مؤقتاً لمراجعة تحديث السجل التجاري والفرع الجديد، ويمكن إعادة تفعيله فوراً.'
  },
  {
    id: 'shop-demo-10',
    name: 'خياطة السمو الشمالي للثياب والمشالح الملكية',
    ownerName: 'فواز بن نايف الشمري',
    username: 'alsumou_north',
    subscriptionPeriod: 'yearly',
    planName: 'الباقة الذهبية (المشاغل المتميزة)',
    planDurationDays: 365,
    tagline: 'هيبة الشتاء وأناقة الصيف بأفخر أنواع الصوف والجوخ',
    commercialReg: '3550192837',
    taxNumber: '300481726300003',
    city: 'تبوك',
    address: 'حي المروج - طريق الملك فيصل',
    phone: '0502244668',
    whatsapp: '0502244668',
    workshopType: 'thobe',
    businessType: 'thobe',
    planId: 'pro',
    subscriptionStartDate: '2026-03-01',
    subscriptionEndDate: '2027-03-01',
    isTrial: false,
    autoRenew: true,
    isActive: true,
    adminNotes: 'متخصص في الأثواب الشتوية الملكية والصوف الإنجليزي والمشالح التراثية المذهبة.'
  },
  STRESS_TEST_SHOP
];

export const INITIAL_ADMIN_SHOPS: TailorShop[] = DEMO_TEN_SHOPS;

export interface ShopSubscriptionDetails {
  status: 'active' | 'expiring' | 'expired';
  label: string;
  badgeClass: string;
  daysRemaining: number;
}

export const parseLocalIsoDate = (dateStr?: string): Date | null => {
  if (!dateStr || typeof dateStr !== 'string') return null;
  const trimmed = dateStr.trim();
  const isoMatch = /^(\d{4})-(\d{2})-(\d{2})/.exec(trimmed);
  if (isoMatch) {
    const y = Number(isoMatch[1]);
    const m = Number(isoMatch[2]) - 1;
    const d = Number(isoMatch[3]);
    const parsed = new Date(y, m, d);
    parsed.setHours(0, 0, 0, 0);
    return Number.isNaN(parsed.getTime()) ? null : parsed;
  }
  const fallback = new Date(trimmed);
  if (Number.isNaN(fallback.getTime())) return null;
  fallback.setHours(0, 0, 0, 0);
  return fallback;
};

export const getShopSubscriptionDetails = (endDateStr: string): ShopSubscriptionDetails => {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const end = parseLocalIsoDate(endDateStr);
  if (!end) {
    return {
      status: 'expired',
      label: 'تاريخ غير محدد',
      badgeClass: 'bg-rose-500/20 text-rose-300 border-rose-500/40',
      daysRemaining: -1
    };
  }

  const diffTime = end.getTime() - today.getTime();
  const daysRemaining = Math.round(diffTime / (1000 * 60 * 60 * 24));

  if (daysRemaining < 0) {
    return {
      status: 'expired',
      label: 'منتهي الصلاحية',
      badgeClass: 'bg-rose-500/20 text-rose-300 border-rose-500/40',
      daysRemaining
    };
  }
  if (daysRemaining <= 7) {
    return {
      status: 'expiring',
      label: 'ينتهي قريباً',
      badgeClass: 'bg-amber-500/20 text-amber-300 border-amber-500/40',
      daysRemaining
    };
  }
  return {
    status: 'active',
    label: 'ساري المفعول',
    badgeClass: 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40',
    daysRemaining
  };
};

export const seedTenDemoShops = (isInitialBoot: boolean = false): TailorShop[] => {
  if (!isInitialBoot) {
    assertAdminPermission('EDIT_WORKSHOPS', 'توليد قائمة المشاغل المرجعية');
  }
  saveAdminShops(DEMO_TEN_SHOPS, true);
  return DEMO_TEN_SHOPS;
};

let cachedAdminShopsRaw: string | null = null;
let cachedAdminShopsList: TailorShop[] | null = null;

export const getAdminShops = (): TailorShop[] => {
  try {
    const raw = localStorage.getItem(ADMIN_SHOPS_KEY);
    if (raw === null) {
      return seedTenDemoShops(true);
    }
    if (raw === cachedAdminShopsRaw && cachedAdminShopsList) {
      return cachedAdminShopsList;
    }
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) {
      return seedTenDemoShops(true);
    }
    const normalized = parsed.map((s: TailorShop) => {
      const { tempPassword: _stripped, ...rest } = s;
      return {
        ...rest,
        workshopType: 'thobe' as WorkshopType,
        availableProductTypes: sanitizeProductTypesInput(s.availableProductTypes, DEFAULT_SHOP_PRODUCT_TYPES)
      };
    });
    cachedAdminShopsRaw = raw;
    cachedAdminShopsList = normalized;
    return normalized;
  } catch {
    return DEMO_TEN_SHOPS;
  }
};

export const clearAllAdminShops = (): void => {
  assertAdminPermission('PURGE_PLATFORM', 'مسح جميع المشاغل الإدارية');
  const emptyRaw = JSON.stringify([]);
  try {
    localStorage.setItem(ADMIN_SHOPS_KEY, emptyRaw);
  } catch {
    // ignore storage access errors
  }
  cachedAdminShopsRaw = emptyRaw;
  cachedAdminShopsList = [];
  logAdminAction('مسح جميع المشاغل', 'كافة المشاغل', 'تمت إزالة قائمة المشاغل الإدارية بالكامل');
};

export const getAdminShopById = (shopId: string): TailorShop | null => {
  if (!shopId) return null;
  const shops = getAdminShops();
  const found = shops.find(s => s.id === shopId);
  if (!found) return null;
  return found;
};

export const saveAdminShops = (shops: TailorShop[], skipPermissionCheck: boolean = false): void => {
  if (!skipPermissionCheck) {
    assertAdminPermission('EDIT_WORKSHOPS', 'تعديل وحفظ بيانات المشاغل');
  }
  const sanitized = shops.map(s => {
    const { tempPassword: _stripped, ...rest } = s;
    return {
      ...rest,
      workshopType: 'thobe' as WorkshopType,
      availableProductTypes: sanitizeProductTypesInput(s.availableProductTypes, DEFAULT_SHOP_PRODUCT_TYPES)
    };
  });
  const serialized = JSON.stringify(sanitized);
  try {
    localStorage.setItem(ADMIN_SHOPS_KEY, serialized);
  } catch {
    // ignore storage access errors
  }
  cachedAdminShopsRaw = serialized;
  cachedAdminShopsList = sanitized;
};

const dispatchWorkshopStatusChanged = (shopId?: string): void => {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('workshopStatusChanged', { detail: { shopId } }));
  }
};

const ADMIN_PENDING_SYNC_KEY = 'ghorzah_pending_admin_sync_v1';

interface PendingAdminMutation {
  id: string;
  method: 'POST' | 'PATCH' | 'PUT' | 'DELETE';
  url: string;
  body?: unknown;
  coalesceKey?: string;
  queuedAt: string;
}

function readPendingAdminSyncQueue(): PendingAdminMutation[] {
  try {
    const raw = localStorage.getItem(ADMIN_PENDING_SYNC_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function writePendingAdminSyncQueue(items: PendingAdminMutation[]): void {
  try {
    if (items.length === 0) {
      localStorage.removeItem(ADMIN_PENDING_SYNC_KEY);
    } else {
      localStorage.setItem(ADMIN_PENDING_SYNC_KEY, JSON.stringify(items.slice(-200)));
    }
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('offlineSyncQueueChanged'));
    }
  } catch {
    // safe fallback
  }
}

export const getPendingAdminSyncCount = (): number => {
  return readPendingAdminSyncQueue().length;
};

let adminFlushInFlight: Promise<number> | null = null;

export const flushPendingAdminSyncQueue = async (): Promise<number> => {
  if (adminFlushInFlight) return adminFlushInFlight;
  const token = getAdminBearerToken();
  if (!token) return 0;
  if (typeof navigator !== 'undefined' && navigator.onLine === false) return 0;

  adminFlushInFlight = (async () => {
    const queue = readPendingAdminSyncQueue();
    if (queue.length === 0) return 0;

    let synced = 0;
    const remaining: PendingAdminMutation[] = [];

    for (const item of queue) {
      try {
        const resp = await fetchWithTimeout(item.url, {
          method: item.method,
          headers: {
            ...(item.body !== undefined ? { 'Content-Type': 'application/json' } : {}),
            Authorization: `Bearer ${token}`
          },
          ...(item.body !== undefined ? { body: JSON.stringify(item.body) } : {})
        }, 8000);
        if (resp.ok || resp.status === 404) {
          synced++;
        } else {
          remaining.push(item);
        }
      } catch {
        remaining.push(item);
      }
    }

    if (remaining.length !== queue.length) {
      writePendingAdminSyncQueue(remaining);
    }
    return synced;
  })();

  try {
    return await adminFlushInFlight;
  } finally {
    adminFlushInFlight = null;
  }
};

if (typeof window !== 'undefined') {
  window.addEventListener('online', () => {
    void flushPendingAdminSyncQueue();
  });
}

const sendOrQueueAdminMutation = (
  method: 'POST' | 'PATCH' | 'PUT' | 'DELETE',
  url: string,
  body?: unknown,
  coalesceKey?: string
): void => {
  const enqueue = () => {
    const queue = readPendingAdminSyncQueue();
    const filtered = coalesceKey
      ? queue.filter((q) => q.coalesceKey !== coalesceKey)
      : queue;
    filtered.push({
      id: `adm_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      method,
      url,
      body,
      coalesceKey,
      queuedAt: new Date().toISOString()
    });
    writePendingAdminSyncQueue(filtered);
  };

  const token = getAdminBearerToken();
  if (!token || (typeof navigator !== 'undefined' && navigator.onLine === false)) {
    if (token || isAdminAuthenticated()) {
      enqueue();
    }
    return;
  }

  invalidateCachedGet('admin:');
  invalidateCachedGet('workshop:config:');
  invalidateCachedGet('platform:announcement');
  void fetchWithTimeout(url, {
    method,
    headers: {
      ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}),
      Authorization: `Bearer ${token}`
    },
    ...(body !== undefined ? { body: JSON.stringify(body) } : {})
  }, 8000)
    .then((resp) => {
      if (!resp.ok && resp.status >= 500) {
        enqueue();
      }
    })
    .catch(() => {
      enqueue();
    });
};

const syncShopUpdateToServer = (shopId: string, body: Record<string, unknown>): void => {
  if (!shopId) return;
  sendOrQueueAdminMutation(
    'PATCH',
    `/api/admin/shops/${encodeURIComponent(shopId)}`,
    body,
    `shop_patch_${shopId}_${Object.keys(body).sort().join(',')}`
  );
};

export const fetchAdminShopsFromServer = async (): Promise<TailorShop[] | null> => {
  const token = getAdminBearerToken();
  if (!token) return null;
  return coalescedCachedGet(
    `admin:shops:${token.slice(-12)}`,
    async () => {
      try {
        const resp = await fetchWithTimeout('/api/admin/shops', {
          headers: { Authorization: `Bearer ${token}` }
        }, 8000);
        const data = await resp.json().catch(() => ({}));
        if (!resp.ok || !data?.success || !Array.isArray(data.shops)) return null;

        const serverShops = data.shops as TailorShop[];
        const localShops = getAdminShops();
        const byId = new Map<string, TailorShop>();

        // Seed local shops first, then let server-authoritative records take precedence
        for (const ls of localShops) {
          byId.set(ls.id, { ...ls, workshopType: 'thobe' });
        }
        const serverIds = new Set<string>();
        for (const ss of serverShops) {
          if (!ss?.id) continue;
          serverIds.add(ss.id);
          const existing = byId.get(ss.id);
          const baseProductTypes = sanitizeProductTypesInput(existing?.availableProductTypes, DEFAULT_SHOP_PRODUCT_TYPES);
          byId.set(ss.id, {
            ...(existing || {}),
            ...ss,
            workshopType: 'thobe',
            featuresEnabled: {
              ...DEFAULT_SHOP_FEATURES,
              ...(existing?.featuresEnabled || {}),
              ...(ss.featuresEnabled || {})
            },
            availableProductTypes: sanitizeProductTypesInput(ss.availableProductTypes, baseProductTypes)
          });
        }

        // Backfill any local-only shops (such as initial demo shops) into server registry once
        const missingOnServer = localShops.filter((ls) => ls?.id && !serverIds.has(ls.id));
        if (missingOnServer.length > 0) {
          void fetchWithTimeout('/api/admin/shops/sync-missing', {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              Authorization: `Bearer ${token}`
            },
            body: JSON.stringify({ shops: missingOnServer })
          }, 8000).catch(() => {});
        }

        const merged = Array.from(byId.values());
        saveAdminShops(merged, true);
        return merged;
      } catch {
        return null;
      }
    },
    10_000
  );
};

export const fetchWorkshopConfigFromServer = async (workshopId: string): Promise<Partial<TailorShop> | null> => {
  const token = getPreferredAuthHeader();
  if (!token || !workshopId) return null;
  return coalescedCachedGet(
    `workshop:config:${workshopId}:${token.slice(-12)}`,
    async () => {
      try {
        const resp = await fetchWithTimeout(`/api/workshops/${encodeURIComponent(workshopId)}/config`, {
          headers: { Authorization: `Bearer ${token}` }
        }, 6000);
        const data = await resp.json().catch(() => ({}));
        if (!resp.ok || !data?.success || !data?.shop) return null;
        return data.shop as Partial<TailorShop>;
      } catch {
        return null;
      }
    },
    15_000
  );
};

export const isSuperAdminSession = (): boolean => {
  try {
    return getVerifiedAdminSession()?.role === 'SUPER_ADMIN';
  } catch {
    return false;
  }
};

export const addAdminShop = (shopData: Omit<TailorShop, 'id'>): TailorShop => {
  assertAdminPermission('EDIT_WORKSHOPS', 'إنشاء وإضافة مشغل جديد');
  if (!shopData.name || !shopData.name.trim()) {
    throw new Error('اسم المشغل مطلوب ولا يمكن أن يكون فارغاً');
  }
  const currentShops = getAdminShops();
  const { tempPassword: _stripped, availableProductTypes: incomingProductTypes, ...restData } = shopData;
  const canAssignProductTypes = isSuperAdminSession();
  const resolvedProductTypes =
    canAssignProductTypes && incomingProductTypes
      ? sanitizeProductTypesInput(incomingProductTypes, DEFAULT_SHOP_PRODUCT_TYPES)
      : { ...DEFAULT_SHOP_PRODUCT_TYPES };
  if (!hasAtLeastOneProductType(resolvedProductTypes)) {
    throw new Error('يجب تفعيل نوع تفصيل واحد على الأقل للمشغل');
  }

  const newShop: TailorShop = {
    ...restData,
    workshopType: 'thobe',
    businessType: shopData.businessType || 'thobe',
    availableProductTypes: resolvedProductTypes,
    id: `shop-${Date.now()}`
  };
  const updated = [newShop, ...currentShops];
  saveAdminShops(updated, true);
  logAdminAction(
    'إنشاء مشغل جديد',
    newShop.name,
    `تمت إضافة المشغل بنجاح (${newShop.city || 'المدينة'}) · الأنواع: ${formatEnabledProductTypesSummary(resolvedProductTypes)}`,
    newShop.id
  );

  sendOrQueueAdminMutation('POST', '/api/admin/shops', newShop, `shop_create_${newShop.id}`);

  return newShop;
};

export const deleteAdminShop = (id: string): TailorShop[] => {
  assertAdminPermission('DELETE_WORKSHOPS', `حذف مشغل (${id})`);
  const currentShops = getAdminShops();
  const targetShop = currentShops.find(s => s.id === id);
  if (!targetShop) {
    throw new Error(`المشغل غير موجود في النظام (معرف: ${id})`);
  }
  const updated = currentShops.filter(s => s.id !== id);
  saveAdminShops(updated, true);
  logAdminAction('حذف مشغل نهائياً', targetShop.name, `تمت إزالة المشغل وسجلاته نهائياً من المنصة (${id})`, id);

  // Clean up registered accounts belonging to this shop
  try {
    const accounts = getRegisteredAccounts();
    const updatedAccounts = accounts.filter(a => a.shopId !== id);
    setRegisteredAccounts(updatedAccounts);
  } catch (err) {
    console.error('Failed to clean up accounts on shop delete', err);
  }

  // Clean up isolated orders, clients, and inventory belonging strictly to this shop
  try {
    const remainingOrders = getStoredOrders().filter(o => o.workshopId !== id);
    saveStoredOrders(remainingOrders);

    const remainingClients = getStoredClients().filter(c => c.workshopId !== id);
    saveStoredClients(remainingClients);

    const remainingFabrics = getStoredFabrics().filter(f => f.workshopId !== id);
    saveStoredFabrics(remainingFabrics);

    const activeProfile = getShopProfile();
    if (activeProfile && activeProfile.id === id) {
      saveShopProfile(updated[0] || DEFAULT_SHOP);
    }
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('workshopStatusChanged', { detail: { shopId: id, deleted: true } }));
    }
  } catch (err) {
    console.error('Failed to clean up workshop tenant records on delete', err);
  }

  sendOrQueueAdminMutation('DELETE', `/api/admin/shops/${encodeURIComponent(id)}`, undefined, `shop_del_${id}`);

  return updated;
};

export const extendShopSubscription = (id: string, daysToAdd: number): TailorShop[] => {
  assertAdminPermission('MANAGE_SUBSCRIPTIONS', 'تمديد اشتراك مشغل');
  if (!daysToAdd || isNaN(daysToAdd) || daysToAdd <= 0) {
    throw new Error('عدد أيام التمديد يجب أن يكون رقماً موجباً أكبر من الصفر');
  }
  const currentShops = getAdminShops();
  const targetShop = currentShops.find(s => s.id === id);
  if (!targetShop) {
    throw new Error(`المشغل غير موجود في النظام (معرف: ${id})`);
  }
  const updated = currentShops.map(s => {
    if (s.id !== id) return s;
    const currentEnd = new Date(s.subscriptionEndDate);
    const now = new Date();
    const base = currentEnd > now ? currentEnd : now;
    base.setDate(base.getDate() + daysToAdd);
    return {
      ...s,
      subscriptionEndDate: base.toISOString().slice(0, 10),
      isTrial: false
    };
  });
  saveAdminShops(updated, true);

  logAdminAction(
    'تمديد اشتراك مشغل',
    targetShop.name,
    `إضافة +${daysToAdd} يوم للصلاحية (الانتهاء الجديد: ${updated.find(s => s.id === id)?.subscriptionEndDate})`,
    id
  );

  try {
    const activeShop = getShopProfile();
    const target = updated.find(s => s.id === id);
    if (activeShop && activeShop.id === id && target) {
      saveShopProfile({
        ...activeShop,
        subscriptionEndDate: target.subscriptionEndDate,
        isTrial: false
      });
    }
    if (target) {
      syncShopUpdateToServer(id, { subscriptionEndDate: target.subscriptionEndDate, isTrial: false });
      dispatchWorkshopStatusChanged(id);
    }
  } catch {
    // safe fallback
  }

  return updated;
};

export const adjustShopSubscriptionDays = (id: string, daysDelta: number): TailorShop[] => {
  assertAdminPermission('MANAGE_SUBSCRIPTIONS', `تعديل أيام اشتراك المشغل (${id})`);
  if (isNaN(daysDelta) || daysDelta === 0) {
    throw new Error('يرجى تحديد عدد أيام صالح للتعديل');
  }
  const currentShops = getAdminShops();
  const targetShop = currentShops.find(s => s.id === id);
  if (!targetShop) {
    throw new Error(`المشغل غير موجود في النظام (معرف: ${id})`);
  }
  const updated = currentShops.map(s => {
    if (s.id !== id) return s;
    const currentEnd = new Date(s.subscriptionEndDate);
    currentEnd.setDate(currentEnd.getDate() + daysDelta);
    return {
      ...s,
      subscriptionEndDate: currentEnd.toISOString().slice(0, 10),
      isTrial: false
    };
  });
  saveAdminShops(updated, true);

  logAdminAction(
    daysDelta >= 0 ? 'تمديد اشتراك المشغل' : 'تقليص مدة الاشتراك',
    targetShop.name,
    `تعديل الصلاحية بمقدار (${daysDelta >= 0 ? `+${daysDelta}` : daysDelta} يوم) - تاريخ الانتهاء الجديد: ${updated.find(s => s.id === id)?.subscriptionEndDate}`,
    id
  );

  try {
    const activeShop = getShopProfile();
    const target = updated.find(s => s.id === id);
    if (activeShop && activeShop.id === id && target) {
      saveShopProfile({
        ...activeShop,
        subscriptionEndDate: target.subscriptionEndDate,
        isTrial: false
      });
    }
    if (target) {
      syncShopUpdateToServer(id, { subscriptionEndDate: target.subscriptionEndDate, isTrial: false });
      dispatchWorkshopStatusChanged(id);
    }
  } catch {
    // safe fallback
  }

  return updated;
};

export const toggleShopActive = (id: string): TailorShop[] => {
  assertAdminPermission('EDIT_WORKSHOPS', `تغيير حالة تفعيل المشغل (${id})`);
  const currentShops = getAdminShops();
  const targetShop = currentShops.find(s => s.id === id);
  if (!targetShop) {
    throw new Error(`المشغل غير موجود في النظام (معرف: ${id})`);
  }
  const currentActive = targetShop.isActive !== false;
  const nextActive = !currentActive;
  const updated = currentShops.map(s => {
    if (s.id !== id) return s;
    return {
      ...s,
      isActive: nextActive,
      status: nextActive ? 'active' : 'suspended',
      suspensionReason: nextActive ? undefined : 'تم إيقاف تشغيل المشغل بقرار من الإدارة العليا'
    };
  });
  saveAdminShops(updated, true);

  logAdminAction(
    nextActive ? 'إعادة تفعيل مشغل' : 'إيقاف وتعليق مشغل',
    targetShop.name,
    nextActive ? 'تم استئناف النشاط واستقبال الطلبات' : 'تم تجميد المشغل مؤقتاً بقرار إداري',
    id
  );

  try {
    const activeShop = getShopProfile();
    const target = updated.find(s => s.id === id);
    if (activeShop && activeShop.id === id && target) {
      saveShopProfile({
        ...activeShop,
        isActive: target.isActive,
        status: target.status,
        suspensionReason: target.suspensionReason
      });
    }
    if (target) {
      syncShopUpdateToServer(id, {
        isActive: target.isActive,
        status: target.status,
        suspensionReason: target.suspensionReason || ''
      });
    }
  } catch {
    // safe fallback
  }

  dispatchWorkshopStatusChanged(id);

  return updated;
};

export const updateAdminShop = (id: string, updates: Partial<TailorShop>): TailorShop[] => {
  assertAdminPermission('EDIT_WORKSHOPS', `تعديل بيانات المشغل (${id})`);
  const currentShops = getAdminShops();
  const target = currentShops.find(s => s.id === id);
  if (!target) {
    throw new Error(`المشغل المطلوب غير موجود في النظام (معرف: ${id})`);
  }
  const { tempPassword: pendingPasswordUpdate, availableProductTypes: incomingProductTypes, ...cleanUpdates } = updates;
  let resolvedProductTypes = sanitizeProductTypesInput(target.availableProductTypes, DEFAULT_SHOP_PRODUCT_TYPES);
  if (incomingProductTypes !== undefined) {
    assertAdminPermission('MANAGE_PRODUCT_TYPES', `تعديل أنواع التفصيل المتاحة للمشغل (${id})`);
    const candidate = sanitizeProductTypesInput(incomingProductTypes, resolvedProductTypes);
    if (!hasAtLeastOneProductType(candidate)) {
      throw new Error('يجب تفعيل نوع تفصيل واحد على الأقل للمشغل');
    }
    resolvedProductTypes = candidate;
  }

  const updated = currentShops.map(s => {
    if (s.id !== id) return s;
    const merged: TailorShop = {
      ...s,
      ...cleanUpdates,
      workshopType: 'thobe',
      availableProductTypes: resolvedProductTypes
    };
    return merged;
  });
  saveAdminShops(updated, true);
  logAdminAction('تعديل بيانات مشغل', target.name, 'تم تحديث البيانات الإدارية للمشغل بنجاح', id);

  try {
    const activeShop = getShopProfile();
    const updatedShop = updated.find(s => s.id === id);
    if (activeShop && activeShop.id === id && updatedShop) {
      saveShopProfile(updatedShop);
    }
    if (updatedShop) {
      const serverPayload = hasAdminPermission('MANAGE_PRODUCT_TYPES')
        ? (updatedShop as unknown as Record<string, unknown>)
        : (() => {
            const { availableProductTypes: _omit, ...rest } = updatedShop as unknown as Record<string, unknown>;
            return rest;
          })();
      syncShopUpdateToServer(id, serverPayload);
      dispatchWorkshopStatusChanged(id);
    }
  } catch {
    // safe fallback
  }

  // Sync registered accounts for this shop if owner/credentials updated
  try {
    const accounts = getRegisteredAccounts();
    const updatedAccounts = accounts.map(a => {
      if (a.shopId === id) {
        if (pendingPasswordUpdate && pendingPasswordUpdate.trim().length >= 6) {
          void cacheWorkshopOfflineVerifier(a, pendingPasswordUpdate.trim());
          void updateWorkshopUserOnServer(a.id, {
            name: cleanUpdates.ownerName || cleanUpdates.name || a.name,
            phone: cleanUpdates.phone || a.phone,
            shopName: cleanUpdates.name || a.shopName,
            password: pendingPasswordUpdate.trim()
          });
        }
        return {
          ...a,
          name: cleanUpdates.ownerName || cleanUpdates.name || a.name,
          username: cleanUpdates.username || a.username,
          phone: cleanUpdates.phone || a.phone,
          shopName: cleanUpdates.name || a.shopName
        };
      }
      return a;
    });
    setRegisteredAccounts(updatedAccounts);
  } catch (err) {
    console.error('Failed to sync accounts on shop update', err);
  }

  return updated;
};

export const updateShopProductTypes = (
  id: string,
  productTypes: Partial<ShopProductTypes>
): TailorShop[] => {
  assertAdminPermission('MANAGE_PRODUCT_TYPES', `تخصيص أنواع التفصيل المتاحة للمشغل (${id})`);
  const currentShops = getAdminShops();
  const target = currentShops.find(s => s.id === id);
  if (!target) {
    throw new Error(`المشغل المطلوب غير موجود في النظام (معرف: ${id})`);
  }

  const base = sanitizeProductTypesInput(target.availableProductTypes, DEFAULT_SHOP_PRODUCT_TYPES);
  const nextTypes = sanitizeProductTypesInput(productTypes, base);
  if (!hasAtLeastOneProductType(nextTypes)) {
    throw new Error('يجب تفعيل نوع تفصيل واحد على الأقل للمشغل');
  }

  const updated = currentShops.map(s => {
    if (s.id !== id) return s;
    return {
      ...s,
      availableProductTypes: nextTypes
    };
  });
  saveAdminShops(updated, true);

  logAdminAction(
    'تحديث أنواع التفصيل المتاحة',
    target.name,
    `الأنواع المفعّلة: ${formatEnabledProductTypesSummary(nextTypes)}`,
    id
  );

  try {
    const activeShop = getShopProfile();
    if (activeShop && activeShop.id === id) {
      saveShopProfile({
        ...activeShop,
        availableProductTypes: nextTypes
      });
    }
    const token = getAdminBearerToken();
    if (token) {
      invalidateCachedGet('workshop:config:');
      invalidateCachedGet('admin:shops:');
      void fetchWithTimeout(`/api/admin/shops/${encodeURIComponent(id)}/product-types`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({ availableProductTypes: nextTypes })
      }, 6000).catch(() => {});
    }
    dispatchWorkshopStatusChanged(id);
  } catch {
    // safe fallback
  }

  return updated;
};

export interface AdminPlanMeta {
  id: SubscriptionPlanId;
  name: string;
  durationDays: number;
  period: 'trial' | 'monthly' | 'quarterly' | 'yearly';
  monthlyEquivalentPrice: number;
  billingLabel: string;
  maxStaffDefault: number;
  maxOrdersDefault: number | 'unlimited';
  description: string;
}

export const ADMIN_PLAN_CATALOG: AdminPlanMeta[] = [
  {
    id: 'trial',
    name: 'فترة تجريبية',
    durationDays: 14,
    period: 'trial',
    monthlyEquivalentPrice: 0,
    billingLabel: 'مجانية (14 يوماً)',
    maxStaffDefault: 3,
    maxOrdersDefault: 50,
    description: 'تجربة شاملة لمدة 14 يوماً بحد 3 موظفين و50 طلباً شهرياً'
  },
  {
    id: 'basic',
    name: 'الباقة الفضية (الأساسية)',
    durationDays: 30,
    period: 'monthly',
    monthlyEquivalentPrice: 99,
    billingLabel: '99 ر.س / شهر',
    maxStaffDefault: 5,
    maxOrdersDefault: 150,
    description: 'مناسبة للمشاغل الناشئة حتى 5 موظفين و150 طلباً شهرياً'
  },
  {
    id: 'monthly',
    name: 'اشتراك شهري قياسي',
    durationDays: 30,
    period: 'monthly',
    monthlyEquivalentPrice: 149,
    billingLabel: '149 ر.س / شهر',
    maxStaffDefault: 10,
    maxOrdersDefault: 'unlimited',
    description: 'صلاحية كاملة شهرياً بطلبات غير محدودة وحتى 10 موظفين'
  },
  {
    id: 'quarterly',
    name: 'اشتراك ربع سنوي',
    durationDays: 90,
    period: 'quarterly',
    monthlyEquivalentPrice: 133,
    billingLabel: '399 ر.س / 3 أشهر',
    maxStaffDefault: 12,
    maxOrdersDefault: 'unlimited',
    description: 'فوترة ربع سنوية مخفضة لثلاثة أشهر متصلة بطلبات غير محدودة'
  },
  {
    id: 'pro',
    name: 'الباقة الذهبية (الاحترافية)',
    durationDays: 180,
    period: 'monthly',
    monthlyEquivalentPrice: 199,
    billingLabel: '199 ر.س / شهر',
    maxStaffDefault: 15,
    maxOrdersDefault: 'unlimited',
    description: 'للمشاغل المتقدمة والنشطة مع أولوية دعم وحتى 15 موظفاً'
  },
  {
    id: 'yearly',
    name: 'اشتراك سنوي (توفير شهرين)',
    durationDays: 365,
    period: 'yearly',
    monthlyEquivalentPrice: 124,
    billingLabel: '1,490 ر.س / سنة',
    maxStaffDefault: 25,
    maxOrdersDefault: 'unlimited',
    description: 'توفير شهرين مجاناً مع كافة ميزات الأتمتة وحتى 25 موظفاً'
  },
  {
    id: 'enterprise',
    name: 'باقة الفروع والمصانع',
    durationDays: 365,
    period: 'yearly',
    monthlyEquivalentPrice: 349,
    billingLabel: '349 ر.س / شهر',
    maxStaffDefault: 50,
    maxOrdersDefault: 'unlimited',
    description: 'أعلى سعة تشغيلية للمشاغل الكبرى متعددة الفروع وحتى 50 موظفاً'
  }
];

export const getAdminPlanMeta = (planId: string | undefined): AdminPlanMeta => {
  return ADMIN_PLAN_CATALOG.find(p => p.id === planId) || ADMIN_PLAN_CATALOG[2];
};

export const resolveNormalizedPlanKey = (shop: TailorShop): SubscriptionPlanId => {
  if (shop.isTrial || shop.planId === 'trial' || shop.subscriptionPeriod === 'trial') return 'trial';
  if (shop.planId === 'enterprise') return 'enterprise';
  if (shop.planId === 'pro') return 'pro';
  if (shop.planId === 'basic') return 'basic';
  if (shop.planId === 'yearly' || (shop.planId === 'monthly' && (shop.planDurationDays === 365 || shop.subscriptionPeriod === 'yearly'))) {
    return 'yearly';
  }
  if (shop.planId === 'quarterly' || (shop.planId === 'monthly' && (shop.planDurationDays === 90 || shop.subscriptionPeriod === 'quarterly'))) {
    return 'quarterly';
  }
  return 'monthly';
};

export const updateShopPlan = (id: string, newPlanId: SubscriptionPlanId): TailorShop[] => {
  assertAdminPermission('MANAGE_SUBSCRIPTIONS', `تغيير باقة المشغل (${id})`);
  const currentShops = getAdminShops();
  const target = currentShops.find(s => s.id === id);
  if (!target) {
    throw new Error(`المشغل المطلوب غير موجود في النظام (معرف: ${id})`);
  }
  const meta = getAdminPlanMeta(newPlanId);
  const isTrial = newPlanId === 'trial';
  const updated = currentShops.map(s => {
    if (s.id !== id) return s;
    return {
      ...s,
      planId: newPlanId,
      planName: meta.name,
      planDurationDays: meta.durationDays,
      subscriptionPeriod: meta.period,
      isTrial,
      maxStaffAllowed: meta.maxStaffDefault,
      maxOrdersMonthly: meta.maxOrdersDefault
    };
  });
  saveAdminShops(updated, true);
  logAdminAction('تغيير باقة المشغل', target.name, `تم تعيين الباقة: ${meta.name} (${meta.billingLabel})`, id);

  try {
    const activeShop = getShopProfile();
    const updatedTarget = updated.find(s => s.id === id);
    if (activeShop && activeShop.id === id && updatedTarget) {
      saveShopProfile({
        ...activeShop,
        planId: updatedTarget.planId,
        planName: updatedTarget.planName,
        planDurationDays: updatedTarget.planDurationDays,
        subscriptionPeriod: updatedTarget.subscriptionPeriod,
        isTrial: updatedTarget.isTrial,
        maxStaffAllowed: updatedTarget.maxStaffAllowed,
        maxOrdersMonthly: updatedTarget.maxOrdersMonthly
      });
    }
    if (updatedTarget) {
      syncShopUpdateToServer(id, {
        planId: updatedTarget.planId,
        planName: updatedTarget.planName,
        planDurationDays: updatedTarget.planDurationDays,
        subscriptionPeriod: updatedTarget.subscriptionPeriod,
        isTrial: updatedTarget.isTrial,
        maxStaffAllowed: updatedTarget.maxStaffAllowed,
        maxOrdersMonthly: updatedTarget.maxOrdersMonthly
      });
      dispatchWorkshopStatusChanged(id);
    }
  } catch {
    // safe fallback
  }

  return updated;
};

export const toggleShopAutoRenew = (id: string, nextAutoRenew: boolean): TailorShop[] => {
  assertAdminPermission('MANAGE_SUBSCRIPTIONS', `تبديل التجديد التلقائي للمشغل (${id})`);
  const currentShops = getAdminShops();
  const target = currentShops.find(s => s.id === id);
  if (!target) {
    throw new Error(`المشغل المطلوب غير موجود في النظام (معرف: ${id})`);
  }
  const updated = currentShops.map(s => (s.id === id ? { ...s, autoRenew: nextAutoRenew } : s));
  saveAdminShops(updated, true);
  logAdminAction(
    nextAutoRenew ? 'تفعيل التجديد التلقائي' : 'إيقاف التجديد التلقائي',
    target.name,
    nextAutoRenew ? 'تم تفعيل التجديد الدوري التلقائي' : 'تم التحويل إلى التجديد اليدوي',
    id
  );
  try {
    const activeShop = getShopProfile();
    if (activeShop && activeShop.id === id) {
      saveShopProfile({ ...activeShop, autoRenew: nextAutoRenew });
    }
    syncShopUpdateToServer(id, { autoRenew: nextAutoRenew });
    dispatchWorkshopStatusChanged(id);
  } catch {
    // safe fallback
  }
  return updated;
};

export const updateShopQuotas = (
  id: string,
  quotas: { maxStaffAllowed?: number; maxOrdersMonthly?: number | 'unlimited' }
): TailorShop[] => {
  assertAdminPermission('MANAGE_SHOP_FEATURES', `تحديث حدود السعة التشغيلية للمشغل (${id})`);
  const currentShops = getAdminShops();
  const target = currentShops.find(s => s.id === id);
  if (!target) {
    throw new Error(`المشغل المطلوب غير موجود في النظام (معرف: ${id})`);
  }
  const updated = currentShops.map(s => {
    if (s.id !== id) return s;
    return {
      ...s,
      ...(typeof quotas.maxStaffAllowed === 'number' ? { maxStaffAllowed: quotas.maxStaffAllowed } : {}),
      ...(quotas.maxOrdersMonthly !== undefined ? { maxOrdersMonthly: quotas.maxOrdersMonthly } : {})
    };
  });
  saveAdminShops(updated, true);
  logAdminAction(
    'تحديث حصص وسعة المشغل',
    target.name,
    `الطاقم: ${quotas.maxStaffAllowed ?? target.maxStaffAllowed ?? 'افتراضي'} | الطلبات الشهرية: ${quotas.maxOrdersMonthly === 'unlimited' ? 'غير محدود' : (quotas.maxOrdersMonthly ?? target.maxOrdersMonthly ?? 'افتراضي')}`,
    id
  );
  try {
    const activeShop = getShopProfile();
    if (activeShop && activeShop.id === id) {
      saveShopProfile({
        ...activeShop,
        ...(typeof quotas.maxStaffAllowed === 'number' ? { maxStaffAllowed: quotas.maxStaffAllowed } : {}),
        ...(quotas.maxOrdersMonthly !== undefined ? { maxOrdersMonthly: quotas.maxOrdersMonthly } : {})
      });
    }
    syncShopUpdateToServer(id, {
      ...(typeof quotas.maxStaffAllowed === 'number' ? { maxStaffAllowed: quotas.maxStaffAllowed } : {}),
      ...(quotas.maxOrdersMonthly !== undefined ? { maxOrdersMonthly: quotas.maxOrdersMonthly } : {})
    });
    dispatchWorkshopStatusChanged(id);
  } catch {
    // safe fallback
  }
  return updated;
};

export interface PlatformAnalytics {
  totalShops: number;
  activeShops: number;
  trialShops: number;
  suspendedShops: number;
  expiringSoonShops: number;
  expiredShops: number;
  estimatedMRR: number;
  estimatedARR: number;
  planStats: { planId: string; name: string; count: number; mrr: number }[];
  cityStats: { city: string; count: number }[];
  businessTypeStats: { type: string; label: string; count: number }[];
}

export const calculatePlatformAnalytics = (shops: TailorShop[]): PlatformAnalytics => {
  let activeShops = 0;
  let trialShops = 0;
  let suspendedShops = 0;
  let expiringSoonShops = 0;
  let expiredShops = 0;
  let estimatedMRR = 0;

  const planBuckets: Record<SubscriptionPlanId, { count: number; mrr: number }> = {
    enterprise: { count: 0, mrr: 0 },
    pro: { count: 0, mrr: 0 },
    monthly: { count: 0, mrr: 0 },
    quarterly: { count: 0, mrr: 0 },
    yearly: { count: 0, mrr: 0 },
    basic: { count: 0, mrr: 0 },
    trial: { count: 0, mrr: 0 }
  };

  const cityCounts: Record<string, number> = {};
  const typeCounts: Record<string, number> = { thobe: 0, dress: 0, suit: 0, all: 0 };

  shops.forEach(shop => {
    const isSuspended = shop.isActive === false;
    if (isSuspended) {
      suspendedShops++;
    }

    const sub = getShopSubscriptionDetails(shop.subscriptionEndDate);
    const pKey = resolveNormalizedPlanKey(shop);
    const meta = getAdminPlanMeta(pKey);

    if (pKey === 'trial') {
      trialShops++;
    }

    const bucket = planBuckets[pKey] || planBuckets.monthly;
    bucket.count += 1;

    if (pKey !== 'trial' && !isSuspended && (sub.status === 'active' || sub.status === 'expiring')) {
      estimatedMRR += meta.monthlyEquivalentPrice;
      bucket.mrr += meta.monthlyEquivalentPrice;
    }

    if (sub.status === 'active' && !isSuspended) activeShops++;
    if (sub.status === 'expiring' && !isSuspended) expiringSoonShops++;
    if (sub.status === 'expired' && !isSuspended) expiredShops++;

    const city = shop.city || 'غير محدد';
    cityCounts[city] = (cityCounts[city] || 0) + 1;

    const bType = shop.businessType || 'thobe';
    typeCounts[bType] = (typeCounts[bType] || 0) + 1;
  });

  const planStats = ADMIN_PLAN_CATALOG.map(meta => ({
    planId: meta.id,
    name: meta.name,
    count: planBuckets[meta.id]?.count || 0,
    mrr: planBuckets[meta.id]?.mrr || 0
  })).filter(ps => ps.count > 0 || ps.planId === 'monthly' || ps.planId === 'trial');

  const cityStats = Object.entries(cityCounts)
    .map(([city, count]) => ({ city, count }))
    .sort((a, b) => b.count - a.count);

  const typeLabels: Record<string, string> = {
    thobe: 'أثواب رجالية',
    dress: 'تفصيل ومناسبات',
    suit: 'بدل رسمية',
    all: 'مشغل شامل'
  };

  const businessTypeStats = Object.entries(typeCounts)
    .map(([type, count]) => ({ type, label: typeLabels[type] || type, count }))
    .filter(item => item.count > 0)
    .sort((a, b) => b.count - a.count);

  return {
    totalShops: shops.length,
    activeShops,
    trialShops,
    suspendedShops,
    expiringSoonShops,
    expiredShops,
    estimatedMRR,
    estimatedARR: estimatedMRR * 12,
    planStats,
    cityStats,
    businessTypeStats
  };
};

export const purgeAllRunningInstances = (): void => {
  assertAdminPermission('PURGE_PLATFORM', 'تصفير شامل وإزالة كافة المشاغل والحسابات');
  clearAllAdminShops();
  purgeAllShopsAndAccounts();
  clearAllWorkshopOrdersAndClients();
  const token = getAdminBearerToken();
  if (token) {
    invalidateCachedGet();
    void fetchWithTimeout('/api/admin/shops/purge', {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` }
    }, 8000).catch(() => {});
  }
};

export const exportAllAdminDataJSON = (): string => {
  const data = {
    shops: getAdminShops(),
    exportDate: new Date().toISOString(),
    version: '3.0.0'
  };
  return JSON.stringify(data, null, 2);
};

export const exportPlatformVaultBackupJSON = async (): Promise<{ json: string; shopsCount: number; usersCount: number }> => {
  const localShops = getAdminShops();
  const vaultRes = await fetchAdminVaultFromServer();
  const shops = vaultRes.success && Array.isArray(vaultRes.shops) && vaultRes.shops.length >= localShops.length
    ? vaultRes.shops
    : localShops;
  const users = vaultRes.success && Array.isArray(vaultRes.users) ? vaultRes.users : [];
  const data = {
    shops,
    users,
    exportDate: new Date().toISOString(),
    version: '5.0.0'
  };
  return {
    json: JSON.stringify(data, null, 2),
    shopsCount: shops.length,
    usersCount: users.length
  };
};

export const isAdminAuthenticated = (): boolean => {
  try {
    return Boolean(getVerifiedAdminSession());
  } catch {
    return false;
  }
};

export const setAdminAuthenticated = (auth: boolean, role?: AdminRole): void => {
  if (auth && role && getAdminBearerToken()) {
    const accounts = getAdminAccounts();
    const matched = accounts.find(a => a.role === role && a.isActive) || {
      id: `admin-${role.toLowerCase()}`,
      name: role === 'SUPER_ADMIN' ? 'المدير العام الأعلى' : role === 'ADMIN' ? 'مدير العمليات' : 'مشرف الدعم والمتابعة',
      username: role.toLowerCase(),
      role,
      email: `${role.toLowerCase()}@tailor.sa`,
      permissions: ROLE_DEFAULT_PERMISSIONS[role] || [],
      isActive: true,
      createdAt: '2026-01-01'
    };
    createAdminSession(matched);
  } else if (auth && role && isOfflineAdminSessionActive()) {
    const existing = getVerifiedAdminSession();
    if (!existing || existing.role !== role) {
      setOfflineVerifiedAdminSession({ role });
    }
  } else {
    try {
      sessionStorage.removeItem(ADMIN_AUTH_KEY);
      sessionStorage.removeItem('tailor_admin_session_role');
    } catch {
      // ignore
    }
    clearAdminSession();
  }
};

export const getPlatformAnnouncement = (): PlatformAnnouncement | null => {
  try {
    const raw = localStorage.getItem(PLATFORM_ANNOUNCEMENT_KEY);
    if (!raw) return null;
    return JSON.parse(raw);
  } catch {
    return null;
  }
};

export const fetchPlatformAnnouncementFromServer = async (): Promise<PlatformAnnouncement | null> => {
  const authToken = getPreferredAuthHeader();
  if (!authToken) return getPlatformAnnouncement();
  return coalescedCachedGet(
    `platform:announcement:${authToken.slice(-12)}`,
    async () => {
      try {
        const resp = await fetchWithTimeout('/api/platform/announcement', {
          headers: { Authorization: `Bearer ${authToken}` }
        }, 5000);
        const data = await resp.json().catch(() => ({}));
        if (!resp.ok || !data?.success) return getPlatformAnnouncement();
        const serverAnn = (data.announcement || null) as PlatformAnnouncement | null;
        if (serverAnn) {
          localStorage.setItem(PLATFORM_ANNOUNCEMENT_KEY, JSON.stringify(serverAnn));
        } else {
          localStorage.removeItem(PLATFORM_ANNOUNCEMENT_KEY);
        }
        return serverAnn;
      } catch {
        return getPlatformAnnouncement();
      }
    },
    20_000
  );
};

export const savePlatformAnnouncement = (announcement: PlatformAnnouncement | null): void => {
  assertAdminPermission('MANAGE_ANNOUNCEMENTS', 'تحديث إعلان المنصة');
  try {
    invalidateCachedGet('platform:announcement');
    if (!announcement) {
      localStorage.removeItem(PLATFORM_ANNOUNCEMENT_KEY);
    } else {
      localStorage.setItem(PLATFORM_ANNOUNCEMENT_KEY, JSON.stringify(announcement));
    }
    sendOrQueueAdminMutation(
      'PUT',
      '/api/admin/announcement',
      announcement ? announcement : { clear: true },
      'platform_announcement'
    );
  } catch {
    // safe fallback
  }
};

export const getAdminActionLogs = (): AdminActionLog[] => {
  try {
    const raw = localStorage.getItem(ADMIN_ACTION_LOGS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
};

export const fetchServerAdminAuditLogs = async (): Promise<AdminActionLog[] | null> => {
  const token = getAdminBearerToken();
  if (!token) return null;
  return coalescedCachedGet(
    `admin:audit-logs:${token.slice(-12)}`,
    async () => {
      try {
        const resp = await fetchWithTimeout('/api/admin/audit-logs', {
          headers: { Authorization: `Bearer ${token}` }
        }, 6000);
        const data = await resp.json().catch(() => ({}));
        if (!resp.ok || !data?.success || !Array.isArray(data.logs)) return null;
        const mapped: AdminActionLog[] = data.logs.map((entry: any) => ({
          id: String(entry.id || ''),
          action: String(entry.action || ''),
          targetShopName: String(entry.targetShopName || 'المنصة'),
          targetShopId: typeof entry.targetShopId === 'string' && entry.targetShopId ? entry.targetShopId : undefined,
          details: String(entry.details || ''),
          timestamp: String(entry.timestamp || ''),
          adminUser: `${entry.actor || 'Admin'} [${entry.actorRole || ''}]`
        }));
        localStorage.setItem(ADMIN_ACTION_LOGS_KEY, JSON.stringify(mapped.slice(0, 100)));
        return mapped;
      } catch {
        return null;
      }
    },
    10_000
  );
};

export const logAdminAction = (action: string, targetShopName: string, details: string = '', targetShopId?: string): void => {
  try {
    const session = getVerifiedAdminSession();
    const adminUser = session ? `${session.admin.name} [${session.role}]` : 'Admin';
    const current = getAdminActionLogs();
    const newEntry: AdminActionLog = {
      id: generateSecureId('act', 4),
      action,
      targetShopName,
      targetShopId,
      details,
      timestamp: new Date().toLocaleString('ar-SA-u-nu-latn', { hour12: true }),
      adminUser
    };
    const updated = [newEntry, ...current].slice(0, 100);
    localStorage.setItem(ADMIN_ACTION_LOGS_KEY, JSON.stringify(updated));

    sendOrQueueAdminMutation('POST', '/api/admin/audit-log', {
      action,
      targetShopName,
      targetShopId,
      details
    });
  } catch {
    // safe fallback
  }
};

export const clearAdminActionLogs = (): void => {
  assertAdminPermission('PURGE_PLATFORM', 'مسح سجل العمليات الإدارية');
  localStorage.setItem(ADMIN_ACTION_LOGS_KEY, JSON.stringify([]));
  sendOrQueueAdminMutation('DELETE', '/api/admin/audit-logs', undefined, 'clear_audit_logs');
};

export const batchExtendShops = (shopIds: string[], daysToAdd: number): TailorShop[] => {
  assertAdminPermission('MANAGE_SUBSCRIPTIONS', 'تمديد اشتراك جماعي للمشاغل');
  const currentShops = getAdminShops();
  const idSet = new Set(shopIds);
  const updated = currentShops.map(s => {
    if (!idSet.has(s.id)) return s;
    const currentEnd = new Date(s.subscriptionEndDate);
    const now = new Date();
    const base = currentEnd > now ? currentEnd : now;
    base.setDate(base.getDate() + daysToAdd);
    return {
      ...s,
      subscriptionEndDate: base.toISOString().slice(0, 10),
      isTrial: false
    };
  });
  saveAdminShops(updated, true);
  logAdminAction('تمديد اشتراك جماعي', `${shopIds.length} مشاغل`, `إضافة +${daysToAdd} يوم للاشتراكات المحددة`);
  return updated;
};

export const batchToggleActive = (shopIds: string[], setActive: boolean, reason?: string): TailorShop[] => {
  assertAdminPermission('EDIT_WORKSHOPS', setActive ? 'تفعيل واستئناف تشغيل جماعي للمشاغل' : 'تعليق وإلغاء تشغيل جماعي للمشاغل');
  const currentShops = getAdminShops();
  const idSet = new Set(shopIds);
  const updated = currentShops.map(s => {
    if (!idSet.has(s.id)) return s;
    return {
      ...s,
      isActive: setActive,
      suspensionReason: setActive ? undefined : (reason || 'تم تعليق الحساب بقرار من الإدارة العليا')
    };
  });
  saveAdminShops(updated, true);
  logAdminAction(
    setActive ? 'تفعيل جماعي للمشاغل' : 'تعليق جماعي للمشاغل',
    `${shopIds.length} مشاغل`,
    setActive ? 'تم إعادة تنشيط المشاغل المحددة' : `السبب: ${reason || 'قرار إداري'}`
  );
  return updated;
};

export const batchDeleteShops = (shopIds: string[]): TailorShop[] => {
  assertAdminPermission('DELETE_WORKSHOPS', 'حذف جماعي للمشاغل');
  const currentShops = getAdminShops();
  const idSet = new Set(shopIds);
  const updated = currentShops.filter(s => !idSet.has(s.id));
  saveAdminShops(updated, true);
  logAdminAction('حذف جماعي', `${shopIds.length} مشاغل`, 'تمت إزالة المشاغل وسجلاتها نهائياً');
  return updated;
};

export const batchUpdatePlan = (
  shopIds: string[], 
  newPlanId: SubscriptionPlanId, 
  planName: string, 
  durationDays: number
): TailorShop[] => {
  assertAdminPermission('MANAGE_SUBSCRIPTIONS', 'ترقية وتعديل باقة جماعي للمشاغل');
  const currentShops = getAdminShops();
  const idSet = new Set(shopIds);
  const updated = currentShops.map(s => {
    if (!idSet.has(s.id)) return s;
    const now = new Date();
    const end = new Date();
    end.setDate(now.getDate() + durationDays);
    return {
      ...s,
      planId: newPlanId,
      planName,
      planDurationDays: durationDays,
      subscriptionPeriod: durationDays === 365 ? 'yearly' : durationDays === 90 ? 'quarterly' : 'monthly',
      subscriptionStartDate: now.toISOString().slice(0, 10),
      subscriptionEndDate: end.toISOString().slice(0, 10),
      isTrial: newPlanId === 'trial'
    };
  });
  saveAdminShops(updated);
  logAdminAction('ترقية/تعديل باقة جماعي', `${shopIds.length} مشاغل`, `تعيين الباقة: ${planName} (${durationDays} يوم)`);
  return updated;
};

export const updateShopFeatures = (shopId: string, features: Partial<ShopFeatures>): TailorShop[] => {
  assertAdminPermission('MANAGE_SHOP_FEATURES', `تعديل ميزات وصلاحيات المشغل (${shopId})`);
  const currentShops = getAdminShops();
  let targetShop = currentShops.find(s => s.id === shopId);
  let resolvedFeatures: Partial<ShopFeatures> = {
    ...(targetShop?.featuresEnabled || DEFAULT_SHOP_FEATURES),
    ...features
  };

  let updated: TailorShop[];
  if (targetShop) {
    updated = currentShops.map(s => {
      if (s.id !== shopId) return s;
      const mergedFeatures: Partial<ShopFeatures> = {
        ...(s.featuresEnabled || DEFAULT_SHOP_FEATURES),
        ...features
      };
      resolvedFeatures = mergedFeatures;
      return {
        ...s,
        featuresEnabled: mergedFeatures
      };
    });
  } else {
    const activeShop = getShopProfile();
    const baseName = activeShop && activeShop.id === shopId ? activeShop.name : `مشغل ${shopId}`;
    const newEntry: TailorShop = {
      ...(activeShop && activeShop.id === shopId ? activeShop : {
        id: shopId,
        name: baseName,
        phone: '',
        city: 'الرياض',
        address: '',
        workshopType: 'thobe',
        businessType: 'thobe',
        planId: 'monthly',
        subscriptionStartDate: new Date().toISOString().slice(0, 10),
        subscriptionEndDate: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10),
        isTrial: false,
        autoRenew: true,
        isActive: true
      }),
      id: shopId,
      featuresEnabled: resolvedFeatures
    };
    targetShop = newEntry;
    updated = [newEntry, ...currentShops];
  }

  saveAdminShops(updated, true);

  try {
    const activeShop = getShopProfile();
    if (activeShop && activeShop.id === shopId) {
      saveShopProfile({
        ...activeShop,
        featuresEnabled: resolvedFeatures
      });
    }
  } catch {
    // safe fallback
  }

  sendOrQueueAdminMutation(
    'PATCH',
    `/api/admin/shops/${encodeURIComponent(shopId)}/features`,
    {
      featuresEnabled: resolvedFeatures,
      shopName: targetShop?.name
    },
    `shop_features_${shopId}`
  );

  logAdminAction('تعديل ميزات وصلاحيات المشغل', targetShop?.name || shopId, 'تحديث الميزات البرمجية المتاحة', shopId);
  dispatchWorkshopStatusChanged(shopId);
  return updated;
};

export const setShopSubscriptionCustomDate = (shopId: string, newEndDate: string, planName?: string): TailorShop[] => {
  assertAdminPermission('MANAGE_SUBSCRIPTIONS', `تحديد موعد انتهاء مخصص لاشتراك المشغل (${shopId})`);
  if (!newEndDate || isNaN(new Date(newEndDate).getTime())) {
    throw new Error('تاريخ الانتهاء المخصص غير صالح');
  }
  const currentShops = getAdminShops();
  const target = currentShops.find(s => s.id === shopId);
  if (!target) {
    throw new Error(`المشغل المطلوب غير موجود في النظام (معرف: ${shopId})`);
  }
  const updated = currentShops.map(s => {
    if (s.id !== shopId) return s;
    return {
      ...s,
      subscriptionEndDate: newEndDate,
      planName: planName || s.planName,
      isTrial: false
    };
  });
  saveAdminShops(updated, true);

  try {
    const activeShop = getShopProfile();
    if (activeShop && activeShop.id === shopId) {
      saveShopProfile({ ...activeShop, subscriptionEndDate: newEndDate, isTrial: false });
    }
  } catch {
    // safe fallback
  }

  syncShopUpdateToServer(shopId, {
    subscriptionEndDate: newEndDate,
    ...(planName ? { planName } : {}),
    isTrial: false
  });
  logAdminAction('تحديد موعد انتهاء مخصص', target.name, `الموعد الجديد: ${newEndDate}`, shopId);
  dispatchWorkshopStatusChanged(shopId);
  return updated;
};

export const setShopSuspension = (shopId: string, suspend: boolean, reason?: string): TailorShop[] => {
  assertAdminPermission('EDIT_WORKSHOPS', suspend ? `تعليق وتجميد المشغل وإلغاء التشغيل (${shopId})` : `استئناف تشغيل المشغل (${shopId})`);
  const currentShops = getAdminShops();
  const target = currentShops.find(s => s.id === shopId);
  if (!target) {
    throw new Error(`المشغل المطلوب غير موجود في النظام (معرف: ${shopId})`);
  }
  const updated = currentShops.map(s => {
    if (s.id !== shopId) return s;
    return {
      ...s,
      isActive: !suspend,
      status: !suspend ? 'active' : 'suspended',
      suspensionReason: suspend ? (reason || 'تم تعليق الحساب مؤقتاً لمراجعة الاشتراك') : undefined
    };
  });
  saveAdminShops(updated, true);

  try {
    const activeShop = getShopProfile();
    if (activeShop && activeShop.id === shopId) {
      saveShopProfile({
        ...activeShop,
        isActive: !suspend,
        status: !suspend ? 'active' : 'suspended',
        suspensionReason: suspend ? reason : undefined
      });
    }
  } catch {
    // safe fallback
  }

  syncShopUpdateToServer(shopId, {
    isActive: !suspend,
    status: !suspend ? 'active' : 'suspended',
    suspensionReason: suspend ? (reason || 'تم تعليق الحساب مؤقتاً لمراجعة الاشتراك') : ''
  });

  logAdminAction(
    suspend ? 'إيقاف وتعليق المشغل' : 'إعادة تفعيل المشغل',
    target.name,
    suspend ? `السبب: ${reason || 'غير محدد'}` : 'تم استئناف النشاط',
    shopId
  );

  dispatchWorkshopStatusChanged(shopId);

  return updated;
};

export const exportSingleShopJSON = (shop: TailorShop): string => {
  const payload = {
    exportType: 'single_shop',
    shop,
    exportDate: new Date().toISOString(),
    version: '4.0.0'
  };
  return JSON.stringify(payload, null, 2);
};

export const importPlatformBackupJSON = (jsonStr: string): { success: boolean; count: number; error?: string } => {
  assertAdminPermission('PURGE_PLATFORM', 'استعادة وتحديث قاعدة بيانات المنصة من ملف خارجي');
  try {
    const parsed = JSON.parse(jsonStr);
    let rawShops: unknown[] = [];
    if (Array.isArray(parsed)) {
      rawShops = parsed;
    } else if (parsed && Array.isArray(parsed.shops)) {
      rawShops = parsed.shops;
    } else if (parsed && parsed.shop && typeof parsed.shop === 'object') {
      rawShops = [parsed.shop];
    } else {
      return { success: false, count: 0, error: 'تنسيق الملف غير متوافق مع نظام النسخ الاحتياطية' };
    }

    if (rawShops.length === 0 || rawShops.length > 500) {
      return { success: false, count: 0, error: 'عدد سجلات المشاغل غير صالح (يجب أن يكون بين 1 و 500).' };
    }

    const sanitizedShops: TailorShop[] = [];
    for (const item of rawShops) {
      if (!item || typeof item !== 'object') {
        return { success: false, count: 0, error: 'يوجد سجل مشغل تالف داخل الملف.' };
      }
      const s = item as Record<string, any>;
      if (typeof s.id !== 'string' || !s.id.trim() || typeof s.name !== 'string' || !s.name.trim()) {
        return { success: false, count: 0, error: 'بيانات المعرف أو اسم المشغل مفقودة في أحد السجلات.' };
      }
      const endDate = typeof s.subscriptionEndDate === 'string' && /^\d{4}-\d{2}-\d{2}/.test(s.subscriptionEndDate)
        ? s.subscriptionEndDate.slice(0, 10)
        : new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
      const startDate = typeof s.subscriptionStartDate === 'string' && /^\d{4}-\d{2}-\d{2}/.test(s.subscriptionStartDate)
        ? s.subscriptionStartDate.slice(0, 10)
        : new Date().toISOString().slice(0, 10);

      sanitizedShops.push({
        id: s.id.trim().slice(0, 64),
        name: s.name.trim().slice(0, 120),
        ownerName: typeof s.ownerName === 'string' ? s.ownerName.slice(0, 120) : undefined,
        username: typeof s.username === 'string' ? s.username.slice(0, 64) : undefined,
        tagline: typeof s.tagline === 'string' ? s.tagline.slice(0, 200) : '',
        city: typeof s.city === 'string' ? s.city.slice(0, 64) : '',
        address: typeof s.address === 'string' ? s.address.slice(0, 200) : '',
        phone: typeof s.phone === 'string' ? s.phone.slice(0, 32) : '',
        whatsapp: typeof s.whatsapp === 'string' ? s.whatsapp.slice(0, 32) : '',
        workshopType: 'thobe',
        businessType: s.businessType === 'dress' || s.businessType === 'suit' || s.businessType === 'all' ? s.businessType : 'thobe',
        planId: typeof s.planId === 'string' ? (s.planId as SubscriptionPlanId) : 'monthly',
        planName: typeof s.planName === 'string' ? s.planName.slice(0, 80) : undefined,
        planDurationDays: typeof s.planDurationDays === 'number' ? s.planDurationDays : undefined,
        subscriptionPeriod: typeof s.subscriptionPeriod === 'string' ? s.subscriptionPeriod : undefined,
        subscriptionStartDate: startDate,
        subscriptionEndDate: endDate,
        isTrial: Boolean(s.isTrial),
        autoRenew: Boolean(s.autoRenew),
        isActive: s.isActive !== false,
        status: s.status === 'suspended' ? 'suspended' : 'active',
        suspensionReason: typeof s.suspensionReason === 'string' ? s.suspensionReason.slice(0, 200) : undefined,
        commercialReg: typeof s.commercialReg === 'string' ? s.commercialReg.slice(0, 40) : undefined,
        taxNumber: typeof s.taxNumber === 'string' ? s.taxNumber.slice(0, 40) : undefined,
        adminNotes: typeof s.adminNotes === 'string' ? s.adminNotes.slice(0, 500) : undefined,
        featuresEnabled: s.featuresEnabled && typeof s.featuresEnabled === 'object' ? s.featuresEnabled : undefined,
        availableProductTypes: sanitizeProductTypesInput(s.availableProductTypes, DEFAULT_SHOP_PRODUCT_TYPES)
      });
    }

    saveAdminShops(sanitizedShops, true);
    logAdminAction('استعادة نسخة احتياطية', `${sanitizedShops.length} مشغل`, 'تمت استعادة البيانات بنجاح من ملف خارجي');
    return { success: true, count: sanitizedShops.length };
  } catch (err: any) {
    return { success: false, count: 0, error: err?.message || 'فشل في قراءة ملف JSON' };
  }
};

const BACKUP_SCRYPT_REGEX = /^scrypt\$[a-f0-9]{32}\$[a-f0-9]{128}$/i;

export const restorePlatformBackupJSON = async (
  jsonStr: string
): Promise<{ success: boolean; shopsCount: number; usersCount: number; error?: string }> => {
  assertAdminPermission('PURGE_PLATFORM', 'استعادة وتحديث قاعدة بيانات المنصة وحساباتها من ملف خارجي');
  try {
    const parsed = JSON.parse(jsonStr);
    let rawShops: unknown[] = [];
    if (Array.isArray(parsed)) {
      rawShops = parsed;
    } else if (parsed && Array.isArray(parsed.shops)) {
      rawShops = parsed.shops;
    } else if (parsed && parsed.shop && typeof parsed.shop === 'object') {
      rawShops = [parsed.shop];
    } else {
      return { success: false, shopsCount: 0, usersCount: 0, error: 'تنسيق الملف غير متوافق مع نظام النسخ الاحتياطية' };
    }

    if (rawShops.length === 0 || rawShops.length > 500) {
      return { success: false, shopsCount: 0, usersCount: 0, error: 'عدد سجلات المشاغل غير صالح (يجب أن يكون بين 1 و 500).' };
    }

    const sanitizedShops: TailorShop[] = [];
    for (const item of rawShops) {
      if (!item || typeof item !== 'object') {
        return { success: false, shopsCount: 0, usersCount: 0, error: 'يوجد سجل مشغل تالف داخل الملف.' };
      }
      const s = item as Record<string, any>;
      if (typeof s.id !== 'string' || !s.id.trim() || typeof s.name !== 'string' || !s.name.trim()) {
        return { success: false, shopsCount: 0, usersCount: 0, error: 'بيانات المعرف أو اسم المشغل مفقودة في أحد السجلات.' };
      }
      const endDate = typeof s.subscriptionEndDate === 'string' && /^\d{4}-\d{2}-\d{2}/.test(s.subscriptionEndDate)
        ? s.subscriptionEndDate.slice(0, 10)
        : new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
      const startDate = typeof s.subscriptionStartDate === 'string' && /^\d{4}-\d{2}-\d{2}/.test(s.subscriptionStartDate)
        ? s.subscriptionStartDate.slice(0, 10)
        : new Date().toISOString().slice(0, 10);

      sanitizedShops.push({
        id: s.id.trim().slice(0, 64),
        name: s.name.trim().slice(0, 120),
        ownerName: typeof s.ownerName === 'string' ? s.ownerName.slice(0, 120) : undefined,
        username: typeof s.username === 'string' ? s.username.slice(0, 64) : undefined,
        tagline: typeof s.tagline === 'string' ? s.tagline.slice(0, 200) : '',
        city: typeof s.city === 'string' ? s.city.slice(0, 64) : '',
        address: typeof s.address === 'string' ? s.address.slice(0, 200) : '',
        phone: typeof s.phone === 'string' ? s.phone.slice(0, 32) : '',
        whatsapp: typeof s.whatsapp === 'string' ? s.whatsapp.slice(0, 32) : '',
        workshopType: 'thobe',
        businessType: s.businessType === 'dress' || s.businessType === 'suit' || s.businessType === 'all' ? s.businessType : 'thobe',
        planId: typeof s.planId === 'string' ? (s.planId as SubscriptionPlanId) : 'monthly',
        planName: typeof s.planName === 'string' ? s.planName.slice(0, 80) : undefined,
        planDurationDays: typeof s.planDurationDays === 'number' ? s.planDurationDays : undefined,
        subscriptionPeriod: typeof s.subscriptionPeriod === 'string' ? s.subscriptionPeriod : undefined,
        subscriptionStartDate: startDate,
        subscriptionEndDate: endDate,
        isTrial: Boolean(s.isTrial),
        autoRenew: Boolean(s.autoRenew),
        isActive: s.isActive !== false,
        status: s.status === 'suspended' ? 'suspended' : 'active',
        suspensionReason: typeof s.suspensionReason === 'string' ? s.suspensionReason.slice(0, 200) : undefined,
        commercialReg: typeof s.commercialReg === 'string' ? s.commercialReg.slice(0, 40) : undefined,
        taxNumber: typeof s.taxNumber === 'string' ? s.taxNumber.slice(0, 40) : undefined,
        adminNotes: typeof s.adminNotes === 'string' ? s.adminNotes.slice(0, 500) : undefined,
        featuresEnabled: s.featuresEnabled && typeof s.featuresEnabled === 'object' ? s.featuresEnabled : undefined,
        availableProductTypes: sanitizeProductTypesInput(s.availableProductTypes, DEFAULT_SHOP_PRODUCT_TYPES)
      });
    }

    const rawUsers: unknown[] = parsed && Array.isArray(parsed.users) ? parsed.users : [];
    const sanitizedUsers: VaultUserRecord[] = [];
    for (const uRaw of rawUsers) {
      if (!uRaw || typeof uRaw !== 'object') continue;
      const u = uRaw as Record<string, any>;
      if (
        typeof u.id !== 'string' ||
        !u.id.trim() ||
        typeof u.username !== 'string' ||
        !u.username.trim() ||
        typeof u.name !== 'string' ||
        !u.name.trim() ||
        typeof u.shopId !== 'string' ||
        !u.shopId.trim() ||
        typeof u.passwordHash !== 'string' ||
        !BACKUP_SCRYPT_REGEX.test(u.passwordHash.trim())
      ) {
        continue;
      }
      sanitizedUsers.push({
        id: u.id.trim().slice(0, 128),
        name: u.name.trim().slice(0, 100),
        username: u.username.trim().toLowerCase().slice(0, 40),
        email: typeof u.email === 'string' ? u.email.trim().toLowerCase().slice(0, 120) : `${u.username.trim().toLowerCase()}@tailor.sa`,
        phone: typeof u.phone === 'string' ? u.phone.trim().slice(0, 30) : '',
        role: u.role === 'owner' || u.role === 'tailor' || u.role === 'receptionist' ? u.role : 'tailor',
        shopId: u.shopId.trim().slice(0, 64),
        shopName: typeof u.shopName === 'string' && u.shopName.trim() ? u.shopName.trim().slice(0, 100) : 'مشغل خياطة',
        avatar: typeof u.avatar === 'string' ? u.avatar.trim().slice(0, 500) : '',
        isActive: u.isActive !== false,
        passwordHash: u.passwordHash.trim(),
        createdAt: typeof u.createdAt === 'string' && u.createdAt.trim() ? u.createdAt.trim().slice(0, 64) : new Date().toISOString(),
        updatedAt: typeof u.updatedAt === 'string' && u.updatedAt.trim() ? u.updatedAt.trim().slice(0, 64) : new Date().toISOString()
      });
    }

    const restoreMode = sanitizedUsers.length > 0 ? 'replace' : 'merge';
    const srvRes = await restoreAdminVaultOnServer({
      mode: restoreMode,
      shops: sanitizedShops,
      users: sanitizedUsers
    });
    if (!srvRes.success) {
      return { success: false, shopsCount: 0, usersCount: 0, error: srvRes.error || 'تعذر حفظ البيانات المستعادة على الخادم.' };
    }

    const finalShops = srvRes.shops && srvRes.shops.length > 0 ? srvRes.shops : sanitizedShops;
    saveAdminShops(finalShops, true);
    if (srvRes.users) {
      setRegisteredAccounts(srvRes.users);
    }

    logAdminAction(
      'استعادة نسخة احتياطية',
      `${finalShops.length} مشغل / ${sanitizedUsers.length} حساب`,
      'تمت استعادة المشاغل والحسابات وكلمات المرور المشفرة بنجاح'
    );
    return { success: true, shopsCount: finalShops.length, usersCount: sanitizedUsers.length };
  } catch (err: any) {
    return { success: false, shopsCount: 0, usersCount: 0, error: err?.message || 'فشل في قراءة ملف JSON' };
  }
};

export const resetShopOrdersOnly = (shopId: string): void => {
  assertAdminPermission('EDIT_WORKSHOPS', `تصفير طلبيات المشغل (${shopId})`);
  const target = getAdminShopById(shopId);
  if (!target) {
    throw new Error(`المشغل المطلوب غير موجود في النظام (معرف: ${shopId})`);
  }
  try {
    const allOrders = getStoredOrders();
    const remainingOrders = allOrders.filter(o => o.workshopId !== shopId);
    saveStoredOrders(remainingOrders);
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('workshopStatusChanged', { detail: { shopId } }));
    }
    logAdminAction('تصفير طلبيات المشغل', target.name, 'تم مسح سجل الطلبات الخاص بالمشغل فقط مع الاحتفاظ بالعملاء وبقية المشاغل', shopId);
  } catch {
    // safe fallback
  }
};

export interface WorkshopLiveStats {
  ordersCount: number;
  clientsCount: number;
  fabricsCount: number;
  staffCount: number;
  urgentOrdersCount: number;
  totalRevenue: number;
  lowStockCount: number;
}

export const getWorkshopLiveStats = (shopId: string): WorkshopLiveStats => {
  const accounts = getRegisteredAccounts();
  const staff = accounts.filter(a => a.shopId === shopId);
  const staffCount = Math.max(1, staff.length);

  try {
    const orders = getStoredOrders().filter(o => o.workshopId === shopId);
    const clients = getStoredClients().filter(c => c.workshopId === shopId);
    const urgent = orders.filter(o => o.isUrgent && o.status !== 'delivered' && o.status !== 'cancelled');
    const revenue = orders
      .filter(o => o.status !== 'cancelled')
      .reduce((sum, o) => sum + (Number(o.totalPrice) || 0), 0);

    const fabrics = getStoredFabrics(shopId);
    const lowStock = fabrics.filter(f => f.quantity <= f.minAlertThreshold);

    return {
      ordersCount: orders.length,
      clientsCount: clients.length,
      fabricsCount: fabrics.length,
      staffCount,
      urgentOrdersCount: urgent.length,
      totalRevenue: revenue,
      lowStockCount: lowStock.length
    };
  } catch {
    return {
      ordersCount: 0,
      clientsCount: 0,
      fabricsCount: 0,
      staffCount,
      urgentOrdersCount: 0,
      totalRevenue: 0,
      lowStockCount: 0
    };
  }
};

export interface AdminAlert {
  id: string;
  type: 'expiring' | 'expired' | 'suspended' | 'new_shop' | 'low_stock';
  title: string;
  description: string;
  severity: 'high' | 'medium' | 'info';
  timestamp: string;
  shopId?: string;
  shopName?: string;
  targetTab: 'shops' | 'subscriptions' | 'users' | 'inventory';
}

export const getAdministrativeAlerts = (shops: TailorShop[]): AdminAlert[] => {
  const alerts: AdminAlert[] = [];
  const today = new Date();

  shops.forEach(shop => {
    const sub = getShopSubscriptionDetails(shop.subscriptionEndDate);

    if (sub.status === 'expired' && shop.isActive !== false) {
      alerts.push({
        id: `alt-exp-${shop.id}`,
        type: 'expired',
        title: `اشتراك منتهي: ${shop.name}`,
        description: `انتهت صلاحية الاشتراك منذ ${Math.abs(sub.daysRemaining)} يوم (${shop.subscriptionEndDate}).`,
        severity: 'high',
        timestamp: shop.subscriptionEndDate,
        shopId: shop.id,
        shopName: shop.name,
        targetTab: 'subscriptions'
      });
    } else if (sub.status === 'expiring' && shop.isActive !== false) {
      alerts.push({
        id: `alt-soon-${shop.id}`,
        type: 'expiring',
        title: `قارب على الانتهاء: ${shop.name}`,
        description: `متبقي ${sub.daysRemaining} أيام فقط على انتهاء اشتراك المشغل (${shop.subscriptionEndDate}).`,
        severity: 'medium',
        timestamp: shop.subscriptionEndDate,
        shopId: shop.id,
        shopName: shop.name,
        targetTab: 'subscriptions'
      });
    }

    if (shop.isActive === false) {
      alerts.push({
        id: `alt-susp-${shop.id}`,
        type: 'suspended',
        title: `مشغل معلق إدارياً: ${shop.name}`,
        description: shop.suspensionReason || 'تم تجميد حساب المشغل بقرار من الإدارة العليا.',
        severity: 'high',
        timestamp: 'نشط حالياً',
        shopId: shop.id,
        shopName: shop.name,
        targetTab: 'shops'
      });
    }

    const createdDate = new Date(shop.subscriptionStartDate);
    const diffDays = Math.ceil((today.getTime() - createdDate.getTime()) / (1000 * 60 * 60 * 24));
    if (diffDays >= 0 && diffDays <= 7) {
      alerts.push({
        id: `alt-new-${shop.id}`,
        type: 'new_shop',
        title: `مشغل جديد انضم للمنصة: ${shop.name}`,
        description: `تم تسجيل المشغل في ${shop.city} بمسؤولية (${shop.ownerName || 'المشرف'}).`,
        severity: 'info',
        timestamp: shop.subscriptionStartDate,
        shopId: shop.id,
        shopName: shop.name,
        targetTab: 'shops'
      });
    }
  });

  try {
    const activeFabrics = getStoredFabrics();
    const low = activeFabrics.filter(f => f.quantity <= f.minAlertThreshold);
    if (low.length > 0) {
      const activeShop = getShopProfile();
      alerts.push({
        id: 'alt-low-stock-active',
        type: 'low_stock',
        title: `تنبيه مخزون: ${low.length} أقمشة أوشكت على النفاد`,
        description: `في مشغل (${activeShop.name}): ${low.map(f => f.name).slice(0, 3).join('، ')} بحاجة لتوريد.`,
        severity: 'medium',
        timestamp: new Date().toISOString().slice(0, 10),
        shopId: activeShop.id,
        shopName: activeShop.name,
        targetTab: 'inventory'
      });
    }
  } catch {
    // safe fallback
  }

  return alerts.sort((a, b) => {
    const order = { high: 1, medium: 2, info: 3 };
    return order[a.severity] - order[b.severity];
  });
};
