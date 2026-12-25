import { AdminRole, AdminPermission, AdminAccount, AdminSession } from '../types';
import { addSecurityLog } from './authStorage';
import { getAdminBearerToken, hasOfflineAdminSessionFlag, setAdminBearerToken, setOfflineAdminSessionFlag } from './sessionTokens';
import { fetchWithTimeout } from './offlineAuth';

const STORAGE_KEYS = {
  ADMIN_ACCOUNTS: 'tailor_rbac_admin_accounts_v3'
};
const OFFLINE_ADMIN_SESSION_SS_KEY = 'ghorzah_ss_offline_admin_session_meta_v1';

interface OfflineAdminSessionMeta {
  role: AdminRole;
  adminId: string;
  expiresAt: number;
  permissions: AdminPermission[];
}

function writeOfflineAdminSessionMeta(meta: OfflineAdminSessionMeta | null): void {
  try {
    if (typeof sessionStorage === 'undefined') return;
    if (meta) {
      sessionStorage.setItem(OFFLINE_ADMIN_SESSION_SS_KEY, JSON.stringify(meta));
    } else {
      sessionStorage.removeItem(OFFLINE_ADMIN_SESSION_SS_KEY);
    }
  } catch {
    // ignore
  }
}

function readOfflineAdminSessionMeta(): OfflineAdminSessionMeta | null {
  try {
    if (typeof sessionStorage === 'undefined') return null;
    const raw = sessionStorage.getItem(OFFLINE_ADMIN_SESSION_SS_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || !parsed.role || !parsed.expiresAt) return null;
    return parsed as OfflineAdminSessionMeta;
  } catch {
    return null;
  }
}

// Module-memory authenticated admin session (requires an active server-signed TK_SRV_ bearer token)
let inMemoryAdminSession: AdminSession | null = null;

// Hierarchy definition: Staff (1) < Admin (2) < Super Admin (3)
export const ROLE_HIERARCHY_LEVEL: Record<AdminRole, number> = {
  STAFF: 1,
  ADMIN: 2,
  SUPER_ADMIN: 3,
  WORKSHOP: 0
};

export const ALL_ADMIN_PERMISSIONS: AdminPermission[] = [
  'VIEW_WORKSHOPS',
  'EDIT_WORKSHOPS',
  'ARCHIVE_WORKSHOPS',
  'DELETE_WORKSHOPS',
  'MANAGE_SHOP_FEATURES',
  'MANAGE_PRODUCT_TYPES',
  'SIMULATE_WORKSHOP',
  'VIEW_USERS',
  'EDIT_USERS',
  'MANAGE_SUBSCRIPTIONS',
  'MANAGE_FINANCE',
  'MANAGE_SUPPORT',
  'VIEW_MONITORING',
  'VIEW_ORDERS',
  'MANAGE_ANNOUNCEMENTS',
  'MANAGE_SETTINGS',
  'VIEW_LOGS',
  'EXPORT_BACKUPS',
  'MANAGE_ADMINS',
  'PURGE_PLATFORM'
];

const STAFF_PERMISSIONS: AdminPermission[] = [
  'VIEW_WORKSHOPS',
  'VIEW_USERS',
  'VIEW_ORDERS',
  'VIEW_LOGS',
  'VIEW_MONITORING'
];

const ADMIN_PERMISSIONS: AdminPermission[] = [
  ...STAFF_PERMISSIONS,
  'EDIT_WORKSHOPS',
  'ARCHIVE_WORKSHOPS',
  'MANAGE_SHOP_FEATURES',
  'SIMULATE_WORKSHOP',
  'EDIT_USERS',
  'MANAGE_SUBSCRIPTIONS',
  'MANAGE_FINANCE',
  'MANAGE_SUPPORT',
  'MANAGE_ANNOUNCEMENTS',
  'MANAGE_SETTINGS',
  'EXPORT_BACKUPS'
];

const SUPER_ADMIN_PERMISSIONS: AdminPermission[] = [...ALL_ADMIN_PERMISSIONS];

export const ADMIN_ROLE_PRESETS: Array<{
  id: string;
  name: string;
  description: string;
  baseRole: 'SUPER_ADMIN' | 'ADMIN' | 'STAFF';
  permissions: AdminPermission[];
}> = [
  {
    id: 'platform_owner',
    name: 'مالك المنصة',
    description: 'سيطرة شاملة على كل المشاغل، الباقات، الصلاحيات، والحوكمة العليا',
    baseRole: 'SUPER_ADMIN',
    permissions: [...ALL_ADMIN_PERMISSIONS]
  },
  {
    id: 'general_manager',
    name: 'مدير عام',
    description: 'إدارة تشغيلية كاملة للمشاغل والاشتراكات والدعم دون التصفير النهائي',
    baseRole: 'ADMIN',
    permissions: [...ADMIN_PERMISSIONS]
  },
  {
    id: 'subscriptions_finance_manager',
    name: 'مدير الاشتراكات والمالية',
    description: 'إدارة الباقات، التمديد، السجل المالي، وتصدير التقارير المالية',
    baseRole: 'ADMIN',
    permissions: [
      'VIEW_WORKSHOPS',
      'MANAGE_SUBSCRIPTIONS',
      'MANAGE_FINANCE',
      'VIEW_LOGS',
      'EXPORT_BACKUPS'
    ]
  },
  {
    id: 'support_manager',
    name: 'مدير الدعم ونجاح العملاء',
    description: 'متابعة تذاكر الدعم، محاكاة الورش بأمان، وإدارة حسابات موظفي الورش',
    baseRole: 'ADMIN',
    permissions: [
      'VIEW_WORKSHOPS',
      'VIEW_USERS',
      'EDIT_USERS',
      'MANAGE_SUPPORT',
      'SIMULATE_WORKSHOP',
      'VIEW_ORDERS',
      'VIEW_LOGS'
    ]
  },
  {
    id: 'technical_ops_manager',
    name: 'مدير تقني وتشغيل',
    description: 'مراقبة أخطاء النظام والأداء، إدارة الميزات، وضبط إعدادات التشغيل',
    baseRole: 'ADMIN',
    permissions: [
      'VIEW_WORKSHOPS',
      'MANAGE_SHOP_FEATURES',
      'VIEW_MONITORING',
      'VIEW_LOGS',
      'MANAGE_SETTINGS'
    ]
  },
  {
    id: 'readonly_auditor',
    name: 'مراقب للقراءة فقط',
    description: 'استعراض البيانات والمراقبة وسجل التدقيق دون أي صلاحية تعديل',
    baseRole: 'STAFF',
    permissions: [...STAFF_PERMISSIONS]
  }
];

export const ROLE_DEFAULT_PERMISSIONS: Record<AdminRole, AdminPermission[]> = {
  SUPER_ADMIN: SUPER_ADMIN_PERMISSIONS,
  ADMIN: ADMIN_PERMISSIONS,
  STAFF: STAFF_PERMISSIONS,
  WORKSHOP: []
};

export function getRoleDefaultPermissions(role: AdminRole): AdminPermission[] {
  return [...(ROLE_DEFAULT_PERMISSIONS[role] || [])];
}

export function sanitizeAdminPermissionList(perms: unknown, fallbackRole: AdminRole = 'STAFF'): AdminPermission[] {
  if (fallbackRole === 'SUPER_ADMIN') {
    return [...ALL_ADMIN_PERMISSIONS];
  }
  if (!Array.isArray(perms)) {
    return getRoleDefaultPermissions(fallbackRole);
  }
  const valid = perms.filter((p): p is AdminPermission =>
    typeof p === 'string' && (ALL_ADMIN_PERMISSIONS as string[]).includes(p)
  );
  return Array.from(new Set(valid));
}

export const PERMISSION_LABELS: Record<
  AdminPermission,
  { title: string; category: string; description: string; minRole: AdminRole }
> = {
  VIEW_WORKSHOPS: {
    title: 'عرض المشاغل',
    category: 'إدارة المشاغل',
    description: 'الاطلاع على قائمة المشاغل وتفاصيلها وحالتها',
    minRole: 'STAFF'
  },
  EDIT_WORKSHOPS: {
    title: 'تعديل المشاغل وتفعيلها',
    category: 'إدارة المشاغل',
    description: 'إضافة وتعديل بيانات المشاغل وتعيين حالة التنشيط أو التعليق',
    minRole: 'ADMIN'
  },
  MANAGE_SHOP_FEATURES: {
    title: 'ميزات المشاغل والحدود',
    category: 'إدارة المشاغل',
    description: 'التحكم بتفعيل المخصص البصري، واتساب، التصدير، وحدود الطاقم والطلبات',
    minRole: 'ADMIN'
  },
  MANAGE_PRODUCT_TYPES: {
    title: 'تخصيص أنواع التفصيل',
    category: 'إدارة المشاغل',
    description: 'تحديد الأقسام المتاحة للمشغل (ثوب، يلق، قميص، بنطلون، بدلة)',
    minRole: 'SUPER_ADMIN'
  },
  SIMULATE_WORKSHOP: {
    title: 'محاكاة ومعاينة المشاغل',
    category: 'إدارة المشاغل',
    description: 'الدخول إلى بيئة المشغل بوضع المحاكاة للمراجعة والدعم',
    minRole: 'ADMIN'
  },
  DELETE_WORKSHOPS: {
    title: 'حذف المشاغل نهائياً',
    category: 'إدارة المشاغل',
    description: 'حذف مشغل نهائياً وسجلاته من المنصة',
    minRole: 'SUPER_ADMIN'
  },
  VIEW_USERS: {
    title: 'عرض المستخدمين',
    category: 'المستخدمين والطاقم',
    description: 'عرض حسابات الملاك والخياطين وموظفي الاستقبال',
    minRole: 'STAFF'
  },
  EDIT_USERS: {
    title: 'إدارة المستخدمين وكلمات المرور',
    category: 'المستخدمين والطاقم',
    description: 'إنشاء وتعديل حسابات الموظفين وتغيير كلمات مرورهم وتفعيلها',
    minRole: 'ADMIN'
  },
  MANAGE_SUBSCRIPTIONS: {
    title: 'إدارة الاشتراكات والباقات',
    category: 'الاشتراكات والطلبات',
    description: 'تمديد الاشتراكات، تغيير الباقات، وتعديل مدد الصلاحية',
    minRole: 'ADMIN'
  },
  VIEW_ORDERS: {
    title: 'مراقبة الطلبات المركزية',
    category: 'الاشتراكات والطلبات',
    description: 'الاطلاع على جميع طلبات المشاغل وحالتها التشغيلية والمالية',
    minRole: 'STAFF'
  },
  MANAGE_ANNOUNCEMENTS: {
    title: 'التعميمات والإعلانات',
    category: 'النظام والأمان',
    description: 'نشر وإدارة التعميمات العامة التي تظهر لجميع المشاغل',
    minRole: 'ADMIN'
  },
  MANAGE_SETTINGS: {
    title: 'إعدادات الأمان والنظام',
    category: 'النظام والأمان',
    description: 'تعديل إعدادات المنصة ومؤقت الخمول وضوابط الدخول',
    minRole: 'ADMIN'
  },
  ARCHIVE_WORKSHOPS: {
    title: 'أرشفة واستعادة المشاغل',
    category: 'إدارة المشاغل',
    description: 'أرشفة حساب مشغل بأمان مع حفظ كامل بياناته وإمكانية استعادته لاحقاً',
    minRole: 'ADMIN'
  },
  MANAGE_FINANCE: {
    title: 'الإدارة المالية والباقات',
    category: 'الاشتراكات والطلبات',
    description: 'إدارة كتالوج الباقات، تسجيل المدفوعات المؤكدة والخصومات، وتصدير السجل المالي',
    minRole: 'ADMIN'
  },
  MANAGE_SUPPORT: {
    title: 'مركز الدعم والتذاكر',
    category: 'التشغيل والدعم',
    description: 'إنشاء وتصنيف ومعالجة تذاكر دعم الورش وتسجيل الملاحظات الداخلية',
    minRole: 'ADMIN'
  },
  VIEW_MONITORING: {
    title: 'مركز المراقبة التشغيلية',
    category: 'التشغيل والدعم',
    description: 'مراقبة صحة الخدمات، أوقات استجابة API، وسجل الأخطاء الفنية وحالة معالجتها',
    minRole: 'STAFF'
  },
  VIEW_LOGS: {
    title: 'سجل العمليات والأمان',
    category: 'النظام والأمان',
    description: 'فحص سجل العمليات الإدارية وسجلات محاولات الدخول',
    minRole: 'STAFF'
  },
  EXPORT_BACKUPS: {
    title: 'تصدير النسخ الاحتياطية',
    category: 'النسخ والحوكمة العليا',
    description: 'تصدير بيانات المنصة والمشاغل وسجلات التدقيق بصيغة JSON',
    minRole: 'ADMIN'
  },
  MANAGE_ADMINS: {
    title: 'إدارة حسابات وصلاحيات الأدمن',
    category: 'النسخ والحوكمة العليا',
    description: 'إنشاء حسابات إدارية جديدة وتعديل صلاحياتها الفردية وكلمات مرورها',
    minRole: 'SUPER_ADMIN'
  },
  PURGE_PLATFORM: {
    title: 'استعادة شاملة وتصفير المنصة',
    category: 'النسخ والحوكمة العليا',
    description: 'عمليات الاستيراد الكامل، التصفير الشامل، ومسح السجلات',
    minRole: 'SUPER_ADMIN'
  }
};

export const PERMISSION_CATEGORIES: { category: string; permissions: AdminPermission[] }[] = [
  {
    category: 'إدارة المشاغل',
    permissions: [
      'VIEW_WORKSHOPS',
      'EDIT_WORKSHOPS',
      'ARCHIVE_WORKSHOPS',
      'MANAGE_SHOP_FEATURES',
      'MANAGE_PRODUCT_TYPES',
      'SIMULATE_WORKSHOP',
      'DELETE_WORKSHOPS'
    ]
  },
  {
    category: 'المستخدمين والطاقم',
    permissions: ['VIEW_USERS', 'EDIT_USERS']
  },
  {
    category: 'الاشتراكات والطلبات',
    permissions: ['MANAGE_SUBSCRIPTIONS', 'MANAGE_FINANCE', 'VIEW_ORDERS']
  },
  {
    category: 'التشغيل والدعم',
    permissions: ['MANAGE_SUPPORT', 'VIEW_MONITORING']
  },
  {
    category: 'النظام والأمان',
    permissions: ['MANAGE_ANNOUNCEMENTS', 'MANAGE_SETTINGS', 'VIEW_LOGS']
  },
  {
    category: 'النسخ والحوكمة العليا',
    permissions: ['EXPORT_BACKUPS', 'MANAGE_ADMINS', 'PURGE_PLATFORM']
  }
];

export const ROLE_LABELS: Record<
  AdminRole,
  {
    title: string;
    badge: string;
    levelLabel: string;
    color: string;
    badgeColor: string;
    borderColor: string;
    desc: string;
    details: string[];
  }
> = {
  SUPER_ADMIN: {
    title: 'المدير العام الأعلى',
    badge: 'SUPER ADMIN',
    levelLabel: 'المستوى الثالث (كامل الصلاحيات)',
    color: 'bg-gradient-to-r from-amber-600/90 to-amber-700/90 text-white border-amber-500/50',
    badgeColor: 'bg-amber-500/15 text-amber-300 border-amber-500/35',
    borderColor: 'border-amber-500/40 hover:border-amber-400',
    desc: 'يمتلك كافة الصلاحيات الست عشرة دون قيود: الحوكمة العليا، إدارة الإداريين، حذف المشاغل، وتخصيص الصلاحيات الفردية.',
    details: [
      'يمتلك كافة الصلاحيات التشغيلية والرقابية والأمنية تلقائياً',
      'إدارة حسابات المشرفين وتفويض الصلاحيات الدقيقة لكل حساب بشكل مستقل',
      'حذف المشاغل، تصفير المنصة، وتصدير/استعادة النسخ الاحتياطية الكاملة'
    ]
  },
  ADMIN: {
    title: 'مدير العمليات',
    badge: 'ADMIN',
    levelLabel: 'المستوى الثاني (تشغيلي متقدم)',
    color: 'bg-gradient-to-r from-sky-600/90 to-sky-700/90 text-white border-sky-500/50',
    badgeColor: 'bg-sky-500/15 text-sky-300 border-sky-500/35',
    borderColor: 'border-sky-500/40 hover:border-sky-400',
    desc: 'إدارة المشاغل، الميزات، الاشتراكات، المستخدمين، المحاكاة، والنسخ الاحتياطي، مع قابلية التفويض المخصص من المدير العام.',
    details: [
      'تعديل المشاغل وميزاتها، تمديد الاشتراكات، وإدارة حسابات المستخدمين',
      'محاكاة حسابات المشاغل ونشر التعميمات وتصدير النسخ الاحتياطية',
      'محجوب افتراضياً عن حذف المشاغل، إدارة الإداريين، أو التصفير الشامل ما لم يُفوّض'
    ]
  },
  STAFF: {
    title: 'مشرف الدعم والمتابعة',
    badge: 'STAFF',
    levelLabel: 'المستوى الأول (رصد ومتابعة)',
    color: 'bg-gradient-to-r from-emerald-600/90 to-emerald-700/90 text-white border-emerald-500/50',
    badgeColor: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/35',
    borderColor: 'border-emerald-500/40 hover:border-emerald-400',
    desc: 'متابعة الدعم الفني، استعراض المشاغل والطلبات والمستخدمين والسجلات للقراءة فقط (أو حسب الصلاحيات المفوضة له).',
    details: [
      'صلاحيات اطلاع ومراقبة للمشاغل، الطلبيات، المستخدمين، وسجلات الأمان',
      'ممنوع افتراضياً من المحاكاة أو التعديل أو الحذف أو التصدير',
      'يمكن للمدير العام تفويض صلاحيات محددة له مثل المحاكاة أو التعميمات'
    ]
  },
  WORKSHOP: {
    title: 'مشترك مشغل عادي',
    badge: 'WORKSHOP',
    levelLabel: 'مستخدم مشغل',
    color: 'from-stone-700 to-stone-800 text-white',
    badgeColor: 'bg-stone-500/20 text-stone-300 border-stone-500/40',
    borderColor: 'border-stone-500/30',
    desc: 'لا يملك أي صلاحيات إدارية عليا.',
    details: ['مستخدم محلي داخل المشغل فقط']
  }
};

export const DEFAULT_ADMIN_ACCOUNTS: AdminAccount[] = [
  {
    id: 'admin-super-primary',
    name: 'المدير العام الأعلى',
    username: 'superadmin',
    role: 'SUPER_ADMIN',
    email: 'superadmin@tailor.sa',
    phone: '0555000001',
    permissions: ROLE_DEFAULT_PERMISSIONS.SUPER_ADMIN,
    isActive: true,
    createdAt: '2026-01-01'
  },
  {
    id: 'admin-ops-general',
    name: 'مدير العمليات',
    username: 'admin',
    role: 'ADMIN',
    email: 'ops@tailor.sa',
    phone: '0555000002',
    permissions: ROLE_DEFAULT_PERMISSIONS.ADMIN,
    isActive: true,
    createdAt: '2026-01-05'
  },
  {
    id: 'admin-support-agent',
    name: 'مشرف الدعم والمتابعة',
    username: 'staff',
    role: 'STAFF',
    email: 'support@tailor.sa',
    phone: '0555000003',
    permissions: ROLE_DEFAULT_PERMISSIONS.STAFF,
    isActive: true,
    createdAt: '2026-01-10'
  }
];

function sanitizeStoredAdminAccount(acc: AdminAccount): AdminAccount {
  const { password: _removed, ...rest } = acc;
  return {
    ...rest,
    permissions: sanitizeAdminPermissionList(acc.permissions, acc.role)
  };
}

export function getAdminAccounts(): AdminAccount[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.ADMIN_ACCOUNTS);
    if (!raw) {
      localStorage.setItem(STORAGE_KEYS.ADMIN_ACCOUNTS, JSON.stringify(DEFAULT_ADMIN_ACCOUNTS));
      return DEFAULT_ADMIN_ACCOUNTS;
    }
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed) || parsed.length === 0) {
      localStorage.setItem(STORAGE_KEYS.ADMIN_ACCOUNTS, JSON.stringify(DEFAULT_ADMIN_ACCOUNTS));
      return DEFAULT_ADMIN_ACCOUNTS;
    }
    return parsed.map(sanitizeStoredAdminAccount);
  } catch {
    return DEFAULT_ADMIN_ACCOUNTS;
  }
}

export function saveAdminAccounts(accounts: AdminAccount[]): void {
  try {
    const sanitized = accounts.map(sanitizeStoredAdminAccount);
    localStorage.setItem(STORAGE_KEYS.ADMIN_ACCOUNTS, JSON.stringify(sanitized));
  } catch {
    // safe fallback
  }
}

export function syncAdminAccountsFromServer(accounts: AdminAccount[]): AdminAccount[] {
  const sanitized = accounts.map(sanitizeStoredAdminAccount);
  saveAdminAccounts(sanitized);
  if (inMemoryAdminSession) {
    const updatedSelf = sanitized.find((a) => a.id === inMemoryAdminSession?.admin.id);
    if (updatedSelf) {
      if (updatedSelf.isActive === false) {
        clearAdminSession();
      } else {
        inMemoryAdminSession = {
          ...inMemoryAdminSession,
          role: updatedSelf.role,
          admin: updatedSelf,
          permissions: updatedSelf.role === 'SUPER_ADMIN' ? [...ALL_ADMIN_PERMISSIONS] : updatedSelf.permissions
        };
      }
    }
  }
  return sanitized;
}

export function createAdminAccount(data: Omit<AdminAccount, 'id' | 'createdAt'>): AdminAccount {
  assertAdminPermission('MANAGE_ADMINS', 'إنشاء حساب إداري جديد');
  const accounts = getAdminAccounts();
  const resolvedPerms = sanitizeAdminPermissionList(data.permissions, data.role);
  const { password: _discardPass, ...safeData } = data;
  const newAccount: AdminAccount = {
    ...safeData,
    id: `admin-${Date.now()}`,
    createdAt: new Date().toISOString().slice(0, 10),
    permissions: resolvedPerms
  };
  const updated = [...accounts, newAccount];
  saveAdminAccounts(updated);
  return newAccount;
}

export function updateAdminAccount(id: string, updates: Partial<AdminAccount>): AdminAccount[] {
  assertAdminPermission('MANAGE_ADMINS', `تعديل الحساب الإداري ${id}`);
  const accounts = getAdminAccounts();
  const target = accounts.find((a) => a.id === id);
  if (target?.id === 'admin-super-primary' && updates.isActive === false) {
    throw new Error('لا يمكن تعطيل حساب المدير العام الرئيسي للنظام');
  }
  const { password: _discardPass, ...safeUpdates } = updates;
  const updated = accounts.map((a) => {
    if (a.id !== id) return a;
    const targetRole = a.id === 'admin-super-primary' ? 'SUPER_ADMIN' : (safeUpdates.role || a.role);
    const nextPerms =
      Array.isArray(safeUpdates.permissions)
        ? sanitizeAdminPermissionList(safeUpdates.permissions, targetRole)
        : safeUpdates.role
          ? getRoleDefaultPermissions(targetRole)
          : sanitizeAdminPermissionList(a.permissions, targetRole);
    return {
      ...a,
      ...safeUpdates,
      role: targetRole,
      permissions: nextPerms
    };
  });
  saveAdminAccounts(updated);
  return updated;
}

export function deleteAdminAccount(id: string): AdminAccount[] {
  assertAdminPermission('MANAGE_ADMINS', `حذف الحساب الإداري ${id}`);
  if (id === 'admin-super-primary') {
    throw new Error('محظور: لا يمكن حذف حساب المدير العام الأساسي للمنصة');
  }
  const accounts = getAdminAccounts();
  const updated = accounts.filter((a) => a.id !== id);
  saveAdminAccounts(updated);
  return updated;
}

// Store server-verified admin session strictly in module memory alongside the bearer token
export function setVerifiedAdminSessionFromServer(params: {
  token: string;
  role: AdminRole;
  adminId: string;
  expiresAt: number;
  permissions: AdminPermission[];
  adminProfile?: Partial<AdminAccount>;
}): AdminSession {
  const accounts = getAdminAccounts();
  const matched =
    accounts.find((a) => a.id === params.adminId) ||
    accounts.find((a) => a.role === params.role && a.isActive) || {
      id: params.adminId || `admin-${params.role.toLowerCase()}`,
      name: ROLE_LABELS[params.role]?.title || params.role,
      username: params.role.toLowerCase(),
      role: params.role,
      email: `${params.role.toLowerCase()}@tailor.sa`,
      permissions: ROLE_DEFAULT_PERMISSIONS[params.role] || [],
      isActive: true,
      createdAt: '2026-01-01'
    };

  const resolvedPerms =
    params.role === 'SUPER_ADMIN'
      ? [...ALL_ADMIN_PERMISSIONS]
      : sanitizeAdminPermissionList(params.permissions, params.role);

  setOfflineAdminSessionFlag(false);
  writeOfflineAdminSessionMeta(null);
  setAdminBearerToken(params.token);
  const mergedAdmin: AdminAccount = {
    ...matched,
    ...(params.adminProfile || {}),
    id: params.adminId || matched.id,
    role: params.role,
    permissions: resolvedPerms
  };
  const session: AdminSession = {
    token: params.token,
    admin: mergedAdmin,
    role: params.role,
    permissions: resolvedPerms,
    expiresAt: params.expiresAt,
    signature: 'server-hmac-verified'
  };
  inMemoryAdminSession = session;
  return session;
}

// Store offline PBKDF2-verified admin session in module memory + sessionStorage metadata (never sets a fake server Bearer token)
export function setOfflineVerifiedAdminSession(params: {
  role: AdminRole;
  adminId?: string;
  permissions?: AdminPermission[];
}): AdminSession {
  const accounts = getAdminAccounts();
  const matched =
    accounts.find((a) => a.id === params.adminId) ||
    accounts.find((a) => a.role === params.role && a.isActive) || {
      id: params.adminId || `admin-${params.role.toLowerCase()}`,
      name: ROLE_LABELS[params.role]?.title || params.role,
      username: params.role.toLowerCase(),
      role: params.role,
      email: `${params.role.toLowerCase()}@tailor.sa`,
      permissions: ROLE_DEFAULT_PERMISSIONS[params.role] || [],
      isActive: true,
      createdAt: '2026-01-01'
    };

  const resolvedPerms =
    params.role === 'SUPER_ADMIN'
      ? [...ALL_ADMIN_PERMISSIONS]
      : sanitizeAdminPermissionList(
          params.permissions && params.permissions.length > 0 ? params.permissions : matched.permissions,
          params.role
        );

  const expiresAt = Date.now() + 4 * 60 * 60 * 1000;
  setAdminBearerToken(null);
  setOfflineAdminSessionFlag(true);
  writeOfflineAdminSessionMeta({
    role: params.role,
    adminId: matched.id,
    expiresAt,
    permissions: resolvedPerms
  });
  const session: AdminSession = {
    token: 'OFFLINE_ADMIN_SESSION',
    admin: {
      ...matched,
      role: params.role,
      permissions: resolvedPerms
    },
    role: params.role,
    permissions: resolvedPerms,
    expiresAt,
    signature: 'offline-pbkdf2-verified'
  };
  inMemoryAdminSession = session;
  return session;
}

function restoreOfflineSessionFromStorage(): AdminSession | null {
  if (!hasOfflineAdminSessionFlag()) return null;
  const meta = readOfflineAdminSessionMeta();
  if (!meta) return null;
  if (Date.now() > meta.expiresAt) {
    clearAdminSession();
    return null;
  }
  const accounts = getAdminAccounts();
  const matched =
    accounts.find((a) => a.id === meta.adminId) ||
    accounts.find((a) => a.role === meta.role && a.isActive) || {
      id: meta.adminId || `admin-${meta.role.toLowerCase()}`,
      name: ROLE_LABELS[meta.role]?.title || meta.role,
      username: meta.role.toLowerCase(),
      role: meta.role,
      email: `${meta.role.toLowerCase()}@tailor.sa`,
      permissions: ROLE_DEFAULT_PERMISSIONS[meta.role] || [],
      isActive: true,
      createdAt: '2026-01-01'
    };
  if (matched.isActive === false) {
    clearAdminSession();
    return null;
  }
  const resolvedPerms =
    meta.role === 'SUPER_ADMIN'
      ? [...ALL_ADMIN_PERMISSIONS]
      : sanitizeAdminPermissionList(meta.permissions, meta.role);
  const restored: AdminSession = {
    token: 'OFFLINE_ADMIN_SESSION',
    admin: {
      ...matched,
      role: meta.role,
      permissions: resolvedPerms
    },
    role: meta.role,
    permissions: resolvedPerms,
    expiresAt: meta.expiresAt,
    signature: 'offline-pbkdf2-verified'
  };
  inMemoryAdminSession = restored;
  return restored;
}

export function isOfflineAdminSessionActive(): boolean {
  const session = getVerifiedAdminSession();
  return Boolean(
    session &&
    session.signature === 'offline-pbkdf2-verified' &&
    Date.now() <= session.expiresAt
  );
}

// Legacy signature preserved only when a genuine server bearer token already exists in memory
export function createAdminSession(adminAccountOrRole: AdminAccount | AdminRole): AdminSession {
  const bearer = getAdminBearerToken();
  if (!bearer) {
    throw new Error('يتطلب إنشاء الجلسة الإدارية مصادقة من الخادم.');
  }
  const role: AdminRole = typeof adminAccountOrRole === 'string' ? adminAccountOrRole : adminAccountOrRole.role;
  const adminId = typeof adminAccountOrRole === 'string' ? `admin-${role.toLowerCase()}` : adminAccountOrRole.id;
  const perms =
    typeof adminAccountOrRole === 'string'
      ? getRoleDefaultPermissions(role)
      : sanitizeAdminPermissionList(adminAccountOrRole.permissions, role);
  return setVerifiedAdminSessionFromServer({
    token: bearer,
    role,
    adminId,
    expiresAt: Date.now() + 4 * 60 * 60 * 1000,
    permissions: perms
  });
}

export function getVerifiedAdminSession(): AdminSession | null {
  if (!inMemoryAdminSession) {
    const restored = restoreOfflineSessionFromStorage();
    if (!restored) return null;
  }
  const isOfflineVerified = inMemoryAdminSession!.signature === 'offline-pbkdf2-verified';
  const token = getAdminBearerToken();
  if (!token && !isOfflineVerified) {
    return null;
  }
  if (Date.now() > inMemoryAdminSession!.expiresAt) {
    clearAdminSession();
    return null;
  }
  const accounts = getAdminAccounts();
  const currentAcc = accounts.find((a) => a.id === inMemoryAdminSession?.admin.id);
  if (currentAcc && currentAcc.isActive === false) {
    clearAdminSession();
    return null;
  }
  return inMemoryAdminSession;
}

export function clearAdminSession(): void {
  inMemoryAdminSession = null;
  setOfflineAdminSessionFlag(false);
  writeOfflineAdminSessionMeta(null);
  setAdminBearerToken(null);
  try {
    if (typeof sessionStorage !== 'undefined') {
      sessionStorage.removeItem('tailor_rbac_admin_session_v3');
      sessionStorage.removeItem(OFFLINE_ADMIN_SESSION_SS_KEY);
    }
  } catch {
    // ignore
  }
}

export function hasAdminPermission(permission: AdminPermission): boolean {
  const session = getVerifiedAdminSession();
  if (!session) return false;
  if (session.role === 'SUPER_ADMIN') return true;
  return session.permissions.includes(permission);
}

export function assertRoleLevel(minimumRole: AdminRole, actionName: string = 'العملية الإدارية'): void {
  const session = getVerifiedAdminSession();
  if (!session) {
    addSecurityLog({
      id: `sec-unauth-${Date.now()}`,
      timestamp: new Date().toLocaleString('ar-SA-u-nu-latn'),
      type: 'admin_failed',
      identifier: 'مجهول',
      ipOrDevice: 'بوابة الحماية الإدارية',
      details: `محاولة تنفيذ [${actionName}] بدون جلسة دور موثوقة.`
    });
    throw new Error(`غير مصرح: يجب تسجيل الدخول بالدور الإداري المناسب لتنفيذ [${actionName}]`);
  }

  const currentLevel = ROLE_HIERARCHY_LEVEL[session.role] || 0;
  const requiredLevel = ROLE_HIERARCHY_LEVEL[minimumRole] || 3;

  if (currentLevel < requiredLevel) {
    addSecurityLog({
      id: `sec-level-denied-${Date.now()}`,
      timestamp: new Date().toLocaleString('ar-SA-u-nu-latn'),
      type: 'admin_failed',
      identifier: session.admin.username,
      ipOrDevice: `دور حالي: ${session.role} (مستوى ${currentLevel})`,
      details: `محاولة تنفيذ [${actionName}] تتطلب مستوى (${ROLE_LABELS[minimumRole]?.title || minimumRole}) على الأقل. تم الرفض الصارم للعملية.`
    });
    throw new Error(
      `مرفوض لعدم كفاية الصلاحيات: دورك الحالي (${ROLE_LABELS[session.role]?.title}) يقع في المستوى (${currentLevel})، وهذه العملية [${actionName}] تتطلب دور (${ROLE_LABELS[minimumRole]?.title}) من المستوى (${requiredLevel}).`
    );
  }
}

export function assertAdminPermission(permission: AdminPermission, actionName: string = 'العملية الإدارية'): void {
  const session = getVerifiedAdminSession();
  if (!session) {
    addSecurityLog({
      id: `sec-unauth-${Date.now()}`,
      timestamp: new Date().toLocaleString('ar-SA-u-nu-latn'),
      type: 'admin_failed',
      identifier: 'مجهول',
      ipOrDevice: 'بوابة الحماية الإدارية',
      details: `محاولة تنفيذ [${actionName}] بدون جلسة دور نشطة.`
    });
    throw new Error(`غير مصرح: يجب تسجيل الدخول كإداري مصرح لتنفيذ ${actionName}`);
  }

  if (session.role === 'SUPER_ADMIN') {
    return;
  }

  if (!session.permissions.includes(permission)) {
    addSecurityLog({
      id: `sec-perm-denied-${Date.now()}`,
      timestamp: new Date().toLocaleString('ar-SA-u-nu-latn'),
      type: 'admin_failed',
      identifier: session.admin.username,
      ipOrDevice: `دور: ${session.role}`,
      details: `تم رفض الوصول: الحساب لا يملك تصريح [${permission}] لتنفيذ [${actionName}].`
    });
    throw new Error(
      `صلاحية غير كافية: الحساب لا يملك تصريح [${PERMISSION_LABELS[permission]?.title || permission}] لتنفيذ هذا الإجراء (${actionName}).`
    );
  }
}

export async function validateSensitiveActionWithServer(params: {
  actionType: string;
  requiredPermission: AdminPermission;
  targetId?: string;
  targetName?: string;
  details?: string;
}): Promise<{ authorized: boolean; error?: string }> {
  const session = getVerifiedAdminSession();
  if (!session) {
    return { authorized: false, error: 'لا توجد جلسة إدارية نشطة.' };
  }

  const verifyLocally = (): { authorized: boolean; error?: string } => {
    if (!hasAdminPermission(params.requiredPermission)) {
      return {
        authorized: false,
        error: `الحساب (${session.admin.username}) لا يملك إذن تنفيذ العملية (${params.requiredPermission})`
      };
    }
    return { authorized: true };
  };

  const token = getAdminBearerToken();
  if (!token || isOfflineAdminSessionActive() || (typeof navigator !== 'undefined' && navigator.onLine === false)) {
    return verifyLocally();
  }

  try {
    const resp = await fetchWithTimeout(
      '/api/admin/validate-action',
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify(params)
      },
      4500
    );
    const data = await resp.json().catch(() => ({}));
    if (data?.offline === true || resp.status === 502 || resp.status === 503 || resp.status === 504) {
      return verifyLocally();
    }
    if (!resp.ok || !data?.authorized) {
      return { authorized: false, error: data?.error || 'تم رفض العملية من الخادم لعدم كفاية الصلاحيات.' };
    }
    return { authorized: true };
  } catch {
    return verifyLocally();
  }
}
