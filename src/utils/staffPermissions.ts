import { AppTab, Order, TailorShop, User, UserRole, WorkshopStaffPermission, WorkshopType } from '../types';
import { isTabAllowedForWorkshop } from './workshopRouting';
import { isShopFeatureEnabled } from './featureFlags';
import { getTailorDeliveryAssignments } from './workshopOperationsStorage';

export const ALL_WORKSHOP_STAFF_PERMISSIONS: WorkshopStaffPermission[] = [
  'dashboard.view',
  'clients.view',
  'clients.manage',
  'orders.view_all',
  'orders.view_assigned',
  'orders.create',
  'orders.edit_status',
  'orders.assign_tailor',
  'orders.delete',
  'customizer.use',
  'inventory.view',
  'inventory.manage',
  'finance.payments',
  'finance.expenses',
  'finance.reports',
  'settings.view',
  'staff.manage',
];

export const ROLE_PERMISSION_PRESETS: Record<UserRole, WorkshopStaffPermission[]> = {
  owner: [...ALL_WORKSHOP_STAFF_PERMISSIONS],
  receptionist: [
    'dashboard.view',
    'clients.view',
    'clients.manage',
    'orders.view_all',
    'orders.create',
    'orders.edit_status',
    'orders.assign_tailor',
    'customizer.use',
    'inventory.view',
    'finance.payments',
  ],
  tailor: [
    'orders.view_assigned',
    'orders.edit_status',
    'customizer.use',
    'inventory.view',
  ],
  accountant: [
    'dashboard.view',
    'clients.view',
    'orders.view_all',
    'finance.payments',
    'finance.expenses',
    'finance.reports',
  ],
};

export interface StaffRoleMeta {
  key: UserRole;
  label: string;
  shortLabel: string;
  description: string;
  badgeTone: 'amber' | 'sky' | 'emerald' | 'indigo';
}

export const STAFF_ROLE_META: Record<UserRole, StaffRoleMeta> = {
  owner: {
    key: 'owner',
    label: 'صاحب المشغل',
    shortLabel: 'المالك',
    description: 'صلاحيات كاملة لإدارة جميع أقسام المشغل وحسابات الموظفين وصلاحياتهم.',
    badgeTone: 'amber',
  },
  receptionist: {
    key: 'receptionist',
    label: 'موظف استقبال',
    shortLabel: 'استقبال',
    description: 'إضافة العملاء، تسجيل الطلبات والمقاسات، وتحصيل الدفعات من الاستقبال.',
    badgeTone: 'sky',
  },
  tailor: {
    key: 'tailor',
    label: 'خياط / قصّاص',
    shortLabel: 'خياط',
    description: 'مشاهدة الطلبات المسندة إليه ومقاساتها وتحديث مراحل القص والخياطة والتجهيز.',
    badgeTone: 'emerald',
  },
  accountant: {
    key: 'accountant',
    label: 'محاسب',
    shortLabel: 'محاسب',
    description: 'تسجيل الإيرادات والمصروفات ومراجعة الحسابات والفواتير والتقارير المالية.',
    badgeTone: 'indigo',
  },
};

export interface StaffPermissionDefinition {
  key: WorkshopStaffPermission;
  label: string;
  description: string;
  group: 'orders_clients' | 'tailoring' | 'inventory' | 'finance' | 'management';
}

export const STAFF_PERMISSION_GROUPS: Array<{
  id: StaffPermissionDefinition['group'];
  title: string;
  subtitle: string;
}> = [
  {
    id: 'orders_clients',
    title: 'العملاء والطلبات',
    subtitle: 'تسجيل العملاء والمقاسات وإنشاء الطلبات ومتابعتها',
  },
  {
    id: 'tailoring',
    title: 'الخياطة ومراحل التنفيذ',
    subtitle: 'تحديث مراحل التفصيل والإسناد للخياطين ومعاينة الموديلات',
  },
  {
    id: 'inventory',
    title: 'الأقمشة والمخزون',
    subtitle: 'الاطلاع على الأقمشة المتوفرة أو تعديل الكميات والموردين',
  },
  {
    id: 'finance',
    title: 'الحسابات والمالية',
    subtitle: 'تسجيل الإيرادات والدفعات والمصروفات والتقارير المالية',
  },
  {
    id: 'management',
    title: 'الإدارة والإعدادات',
    subtitle: 'الصفحة الرئيسية والإعدادات وسجل النشاط',
  },
];

export const STAFF_PERMISSION_DEFINITIONS: StaffPermissionDefinition[] = [
  {
    key: 'clients.view',
    label: 'عرض العملاء والمقاسات',
    description: 'الاطلاع على ملفات العملاء وسجل مقاساتهم المحفوظة',
    group: 'orders_clients',
  },
  {
    key: 'clients.manage',
    label: 'إضافة وتعديل العملاء',
    description: 'إنشاء ملفات عملاء جدد وتحديث المقاسات والبيانات',
    group: 'orders_clients',
  },
  {
    key: 'orders.view_all',
    label: 'عرض جميع طلبات المشغل',
    description: 'الاطلاع على كل الطلبات في المشغل (وليس المسندة فقط)',
    group: 'orders_clients',
  },
  {
    key: 'orders.view_assigned',
    label: 'عرض الطلبات المسندة إليه فقط',
    description: 'مخصص للخياط لمتابعة الطلبات المسندة له ومواصفاتها بدقة',
    group: 'tailoring',
  },
  {
    key: 'orders.create',
    label: 'تسجيل طلبات جديدة وتعديلها',
    description: 'فتح طلبات تفصيل جديدة وتعديل تفاصيل الطلب',
    group: 'orders_clients',
  },
  {
    key: 'orders.edit_status',
    label: 'تحديث مراحل الخياطة والتجهيز',
    description: 'نقل الطلب بين مراحل القص، الخياطة، البروفة، الجاهز والتسليم',
    group: 'tailoring',
  },
  {
    key: 'orders.assign_tailor',
    label: 'إسناد الطلبات للخياطين',
    description: 'تحديد الخياط المسؤول عن تنفيذ كل طلب ومتابعة تسليمات الخياطين',
    group: 'tailoring',
  },
  {
    key: 'orders.delete',
    label: 'حذف وإلغاء الطلبات',
    description: 'صلاحية حساسة لحذف الطلبات أو نقلها لسلة المحذوفات',
    group: 'orders_clients',
  },
  {
    key: 'customizer.use',
    label: 'المخصص البصري ومعاينة الموديلات',
    description: 'معاينة الثوب والياقات والكبكات والتصاميم',
    group: 'tailoring',
  },
  {
    key: 'inventory.view',
    label: 'الاطلاع على الأقمشة والمخزون',
    description: 'معرفة الأقمشة والألوان والكميات المتوفرة',
    group: 'inventory',
  },
  {
    key: 'inventory.manage',
    label: 'إدارة المخزون والموردين',
    description: 'إضافة وتعديل الأقمشة وحركات الجرد والمشتريات والمرتجعات',
    group: 'inventory',
  },
  {
    key: 'finance.payments',
    label: 'تسجيل الإيرادات والفواتير',
    description: 'تحصيل الدفعات ونقطة البيع السريعة وعرض فواتير المبيعات',
    group: 'finance',
  },
  {
    key: 'finance.expenses',
    label: 'المصروفات ومراجعة الحسابات',
    description: 'تسجيل المصروفات والرواتب ومراجعة كشف الحساب والتدفق النقدي',
    group: 'finance',
  },
  {
    key: 'finance.reports',
    label: 'التقارير المالية والأداء',
    description: 'عرض ملخص الأرباح والمبيعات وتحليلات الأداء',
    group: 'finance',
  },
  {
    key: 'dashboard.view',
    label: 'عرض الشاشة الرئيسية',
    description: 'الوصول إلى لوحة المتابعة اليومية والاختصارات السريعة',
    group: 'management',
  },
  {
    key: 'settings.view',
    label: 'إعدادات المشغل وسجل النشاط',
    description: 'تعديل تفضيلات الطباعة والمظهر والاطلاع على سجل النشاط',
    group: 'management',
  },
];

const VALID_PERMISSIONS_SET = new Set<string>(ALL_WORKSHOP_STAFF_PERMISSIONS);

export function sanitizeStaffPermissions(
  raw: unknown,
  fallbackRole?: UserRole
): WorkshopStaffPermission[] {
  if (fallbackRole === 'owner') {
    return [...ALL_WORKSHOP_STAFF_PERMISSIONS];
  }
  if (!Array.isArray(raw)) {
    return fallbackRole ? [...(ROLE_PERMISSION_PRESETS[fallbackRole] || ROLE_PERMISSION_PRESETS.tailor)] : [];
  }
  const unique = new Set<WorkshopStaffPermission>();
  for (const item of raw) {
    if (typeof item === 'string' && VALID_PERMISSIONS_SET.has(item)) {
      // Never grant staff.manage to non-owner roles via client payload (owner already returned above)
      if (item === 'staff.manage' && fallbackRole) {
        continue;
      }
      unique.add(item as WorkshopStaffPermission);
    }
  }
  return Array.from(unique);
}

export function getRoleArabicLabel(role?: UserRole | null): string {
  if (!role) return 'مستخدم';
  return STAFF_ROLE_META[role]?.label || 'موظف';
}

export function getRoleShortArabicLabel(role?: UserRole | null): string {
  if (!role) return 'مستخدم';
  return STAFF_ROLE_META[role]?.shortLabel || 'موظف';
}

export function getEffectiveStaffPermissions(user?: User | null): WorkshopStaffPermission[] {
  if (!user) return [];
  if (user.role === 'owner') {
    return [...ALL_WORKSHOP_STAFF_PERMISSIONS];
  }
  if (Array.isArray(user.permissions) && user.permissions.length > 0) {
    return sanitizeStaffPermissions(user.permissions, user.role);
  }
  return [...(ROLE_PERMISSION_PRESETS[user.role] || ROLE_PERMISSION_PRESETS.tailor)];
}

export function hasStaffPermission(
  user: User | null | undefined,
  permission: WorkshopStaffPermission
): boolean {
  if (!user) return false;
  if (user.role === 'owner') return true;
  const perms = getEffectiveStaffPermissions(user);
  if (permission === 'orders.view_assigned') {
    return perms.includes('orders.view_assigned') || perms.includes('orders.view_all');
  }
  return perms.includes(permission);
}

export function hasAnyStaffPermission(
  user: User | null | undefined,
  permissions: WorkshopStaffPermission[]
): boolean {
  return permissions.some((p) => hasStaffPermission(user, p));
}

export function isTailorScopedToAssignedOrders(user?: User | null): boolean {
  if (!user || user.role === 'owner') return false;
  const perms = getEffectiveStaffPermissions(user);
  return perms.includes('orders.view_assigned') && !perms.includes('orders.view_all');
}

export function canUserSeeFinancials(user?: User | null): boolean {
  if (!user) return false;
  if (user.role === 'owner') return true;
  return hasAnyStaffPermission(user, [
    'finance.payments',
    'finance.expenses',
    'finance.reports',
    'orders.create',
  ]);
}

export function canUserAccessTab(user: User | null | undefined, tab: AppTab | string): boolean {
  if (!user) return false;
  if (user.role === 'owner') return true;

  switch (tab) {
    case 'dashboard':
      return hasStaffPermission(user, 'dashboard.view');
    case 'orders':
    case 'yalak':
    case 'neckties':
    case 'graduation':
      return hasAnyStaffPermission(user, ['orders.view_all', 'orders.view_assigned', 'orders.create']);
    case 'clients':
      return hasAnyStaffPermission(user, ['clients.view', 'clients.manage']);
    case 'inventory':
      return hasAnyStaffPermission(user, ['inventory.view', 'inventory.manage']);
    case 'suppliers':
    case 'returns':
      return hasStaffPermission(user, 'inventory.manage');
    case 'customizer':
      return hasStaffPermission(user, 'customizer.use');
    case 'tailorDeliveries':
      return hasAnyStaffPermission(user, ['orders.assign_tailor', 'orders.view_assigned', 'orders.edit_status']);
    case 'invoices':
      return hasAnyStaffPermission(user, ['finance.payments', 'finance.reports']);
    case 'accounts':
      return hasAnyStaffPermission(user, ['finance.expenses', 'finance.payments']);
    case 'reports':
      return hasStaffPermission(user, 'finance.reports');
    case 'activity':
    case 'settings':
      return hasAnyStaffPermission(user, ['settings.view', 'staff.manage']);
    default:
      return false;
  }
}

export function getDefaultTabForUser(
  user: User | null | undefined,
  shop?: TailorShop | null,
  workshopType: WorkshopType = 'thobe'
): AppTab {
  const candidates: AppTab[] = [
    'dashboard',
    'orders',
    'accounts',
    'clients',
    'invoices',
    'inventory',
    'tailorDeliveries',
    'customizer',
    'reports',
    'settings',
  ];

  for (const tab of candidates) {
    if (!isTabAllowedForWorkshop(tab, workshopType)) continue;
    if (tab === 'customizer' && shop && !isShopFeatureEnabled(shop, 'thobeCustomizer')) continue;
    if (canUserAccessTab(user, tab)) {
      return tab;
    }
  }
  return 'orders';
}

function normalizeMatchText(value?: string): string {
  return (value || '').trim().toLowerCase();
}

export function isOrderAssignedToUser(
  order: Order,
  user: User | null | undefined,
  workshopId?: string
): boolean {
  if (!user) return false;
  if (order.assignedTailorId && order.assignedTailorId === user.id) {
    return true;
  }
  const userNameNorm = normalizeMatchText(user.name);
  const userUsernameNorm = normalizeMatchText(user.username);
  const orderTailorNorm = normalizeMatchText(order.assignedTailorName);
  if (orderTailorNorm && (orderTailorNorm === userNameNorm || (userUsernameNorm && orderTailorNorm === userUsernameNorm))) {
    return true;
  }

  // Bridge legacy tailor assignment stored in workshopOperationsStorage
  const resolvedWorkshopId = workshopId || order.workshopId || user.shopId;
  if (resolvedWorkshopId) {
    const legacy = getTailorDeliveryAssignments(resolvedWorkshopId)[order.id];
    if (legacy) {
      const legacyNorm = normalizeMatchText(legacy.tailorName);
      if (legacyNorm && (legacyNorm === userNameNorm || (userUsernameNorm && legacyNorm === userUsernameNorm))) {
        return true;
      }
    }
  }

  return false;
}

export function filterOrdersForStaffUser(
  orders: Order[],
  user: User | null | undefined,
  workshopId?: string
): Order[] {
  if (!user || user.role === 'owner') return orders;
  if (!isTailorScopedToAssignedOrders(user)) {
    return hasStaffPermission(user, 'orders.view_all') || hasStaffPermission(user, 'orders.create')
      ? orders
      : [];
  }
  return orders.filter((order) => isOrderAssignedToUser(order, user, workshopId));
}

export function validateStaffPinFormat(rawPin: string): { ok: boolean; normalized: string; error?: string } {
  const normalized = rawPin
    .replace(/[٠-٩]/g, (d) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)))
    .replace(/[۰-۹]/g, (d) => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(d)))
    .trim();
  if (!/^\d{4,6}$/.test(normalized)) {
    return {
      ok: false,
      normalized,
      error: 'رمز PIN يجب أن يتكون من 4 إلى 6 أرقام فقط.',
    };
  }
  return { ok: true, normalized };
}
