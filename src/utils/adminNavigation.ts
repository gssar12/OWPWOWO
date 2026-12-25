import type {
  AdminAccount,
  AdminActionLog,
  AdminPermission,
  FinanceLedgerEntry,
  SupportTicket,
  TailorShop
} from '../types';
import type { RegisteredAccount } from './authStorage';
import type { AdminNavGroupId, AdminTab } from '../components/admin/adminTypes';

export interface AdminNavBadgeCounts {
  shops: number;
  urgentSubscriptions: number;
  financeEntries: number;
  users: number;
  admins: number;
  orders: number;
  fabrics: number;
  openTickets: number;
  openErrors: number;
  unresolvedAlerts: number;
  auditLogs: number;
}

export interface AdminNavItemDef {
  id: AdminTab;
  groupId: AdminNavGroupId;
  label: string;
  shortLabel: string;
  description: string;
  /** Empty array means available to every authenticated admin role */
  anyOfPermissions: AdminPermission[];
  countKey?: keyof AdminNavBadgeCounts;
  /** Marks counts that represent alerts/action-required items rather than passive totals */
  isAlertCount?: boolean;
  alertTone?: 'rose' | 'amber' | 'sky';
}

export interface AdminNavGroupDef {
  id: AdminNavGroupId;
  title: string;
  defaultOpen: boolean;
}

export interface ResolvedAdminNavItem extends AdminNavItemDef {
  count: number | null;
}

export interface ResolvedAdminNavGroup extends AdminNavGroupDef {
  items: ResolvedAdminNavItem[];
  alertTotal: number;
}

export const ADMIN_NAV_GROUPS: AdminNavGroupDef[] = [
  { id: 'command', title: 'القيادة والرقابة', defaultOpen: true },
  { id: 'workshops_ops', title: 'الورش والعمليات', defaultOpen: true },
  { id: 'billing_finance', title: 'الاشتراكات والمالية', defaultOpen: true },
  { id: 'identity_access', title: 'المستخدمون والصلاحيات', defaultOpen: true },
  { id: 'features_support', title: 'الميزات والدعم', defaultOpen: false },
  { id: 'system_governance', title: 'النظام والإعدادات', defaultOpen: false }
];

export const ADMIN_NAV_ITEMS: AdminNavItemDef[] = [
  // 1. القيادة والرقابة
  {
    id: 'dashboard',
    groupId: 'command',
    label: 'مركز القيادة',
    shortLabel: 'القيادة',
    description: 'نظرة تنفيذية فورية على صحة المنصة، الاشتراكات العاجلة، والنشاط الأخير.',
    anyOfPermissions: []
  },
  {
    id: 'alerts',
    groupId: 'command',
    label: 'التنبيهات',
    shortLabel: 'التنبيهات',
    description: 'متابعة وفرز تنبيهات الاشتراكات المنتهية، المخزون، والحالات الحرجة.',
    anyOfPermissions: ['VIEW_WORKSHOPS', 'MANAGE_SUBSCRIPTIONS', 'VIEW_ORDERS'],
    countKey: 'unresolvedAlerts',
    isAlertCount: true,
    alertTone: 'rose'
  },
  {
    id: 'analytics',
    groupId: 'command',
    label: 'التقارير والتحليلات',
    shortLabel: 'التقارير',
    description: 'مؤشرات النمو، الإيراد المتكرر (MRR/ARR)، التوزيع الجغرافي، وأداء الورش.',
    anyOfPermissions: ['VIEW_WORKSHOPS', 'MANAGE_FINANCE', 'VIEW_ORDERS']
  },

  // 2. الورش والعمليات
  {
    id: 'shops',
    groupId: 'workshops_ops',
    label: 'إدارة الورش',
    shortLabel: 'الورش',
    description: 'دليل الورش المسجلة، حالات الاشتراك، الإيقاف والأرشفة، والدخول الإداري الموثّق.',
    anyOfPermissions: ['VIEW_WORKSHOPS'],
    countKey: 'shops'
  },
  {
    id: 'orders',
    groupId: 'workshops_ops',
    label: 'الطلبات المركزية',
    shortLabel: 'الطلبات',
    description: 'استعراض طلبات التفصيل عبر جميع الورش وحالات الإنجاز والتحصيل.',
    anyOfPermissions: ['VIEW_ORDERS'],
    countKey: 'orders'
  },
  {
    id: 'inventory',
    groupId: 'workshops_ops',
    label: 'المخزون والأقمشة',
    shortLabel: 'المخزون',
    description: 'متابعة أرصدة الأقمشة والخامات والتنبيهات المنخفضة على مستوى المنصة.',
    anyOfPermissions: ['VIEW_ORDERS', 'VIEW_WORKSHOPS'],
    countKey: 'fabrics'
  },

  // 3. الاشتراكات والمالية
  {
    id: 'subscriptions',
    groupId: 'billing_finance',
    label: 'الاشتراكات والتجديد',
    shortLabel: 'الاشتراكات',
    description: 'إدارة فترات الاشتراك، التمديد السريع، تغيير الباقات، والتجديد التلقائي.',
    anyOfPermissions: ['MANAGE_SUBSCRIPTIONS', 'VIEW_WORKSHOPS'],
    countKey: 'urgentSubscriptions',
    isAlertCount: true,
    alertTone: 'amber'
  },
  {
    id: 'finance',
    groupId: 'billing_finance',
    label: 'المالية والباقات',
    shortLabel: 'المالية',
    description: 'السجل المالي للإيرادات المؤكدة والمستحقة وكتالوج باقات المنصة وحدودها.',
    anyOfPermissions: ['MANAGE_FINANCE', 'MANAGE_SUBSCRIPTIONS'],
    countKey: 'financeEntries'
  },

  // 4. المستخدمون والصلاحيات
  {
    id: 'users',
    groupId: 'identity_access',
    label: 'حسابات الورش',
    shortLabel: 'الحسابات',
    description: 'إدارة حسابات ملاك الورش، الخياطين، وموظفي الاستقبال وإعادة ضبط كلمات المرور.',
    anyOfPermissions: ['VIEW_USERS'],
    countKey: 'users'
  },
  {
    id: 'admins',
    groupId: 'identity_access',
    label: 'الإداريون والصلاحيات',
    shortLabel: 'الصلاحيات',
    description: 'حسابات فريق الإدارة العليا، الأدوار الهرمية، ومصفوفة الصلاحيات التفصيلية.',
    anyOfPermissions: ['MANAGE_ADMINS', 'MANAGE_SETTINGS'],
    countKey: 'admins'
  },

  // 5. الميزات والدعم
  {
    id: 'features',
    groupId: 'features_support',
    label: 'الميزات والوحدات',
    shortLabel: 'الميزات',
    description: 'تفعيل وتعطيل وحدات التفصيل ومزايا النظام لكل ورشة أو بشكل جماعي.',
    anyOfPermissions: ['MANAGE_SHOP_FEATURES', 'MANAGE_PRODUCT_TYPES', 'VIEW_WORKSHOPS']
  },
  {
    id: 'support',
    groupId: 'features_support',
    label: 'الدعم الفني',
    shortLabel: 'الدعم',
    description: 'متابعة تذاكر الورش، إسناد المسؤولين، والردود والملاحظات الإدارية الداخلية.',
    anyOfPermissions: ['MANAGE_SUPPORT', 'VIEW_WORKSHOPS'],
    countKey: 'openTickets',
    isAlertCount: true,
    alertTone: 'sky'
  },

  // 6. النظام والإعدادات
  {
    id: 'monitoring',
    groupId: 'system_governance',
    label: 'مراقبة النظام',
    shortLabel: 'المراقبة',
    description: 'حالة الخادم، زمن استجابة الواجهات، أحجام التخزين، وسجل أخطاء النظام.',
    anyOfPermissions: ['VIEW_MONITORING'],
    countKey: 'openErrors',
    isAlertCount: true,
    alertTone: 'rose'
  },
  {
    id: 'logs',
    groupId: 'system_governance',
    label: 'سجل التدقيق',
    shortLabel: 'التدقيق',
    description: 'سجل زمني موثّق لجميع العمليات الإدارية والأمنية وتغييرات الورش والاشتراكات.',
    anyOfPermissions: ['VIEW_LOGS'],
    countKey: 'auditLogs'
  },
  {
    id: 'global_settings',
    groupId: 'system_governance',
    label: 'إعدادات المنصة',
    shortLabel: 'المنصة',
    description: 'هوية المنصة، سياسات التسجيل والتجربة، التعميم الرسمي، وحوكمة المساعد الذكي.',
    anyOfPermissions: ['MANAGE_SETTINGS', 'MANAGE_ANNOUNCEMENTS']
  },
  {
    id: 'settings',
    groupId: 'system_governance',
    label: 'الأمان والنسخ الاحتياطي',
    shortLabel: 'الأمان',
    description: 'البوابة الأمنية، مفاتيح المرور، سياسات الجلسات، النسخ الاحتياطي، والمنطقة الحساسة.',
    anyOfPermissions: ['MANAGE_SETTINGS', 'EXPORT_BACKUPS', 'PURGE_PLATFORM']
  }
];

export function canAccessAdminTab(
  tab: AdminTab,
  hasPermission: (perm: AdminPermission) => boolean
): boolean {
  const def = ADMIN_NAV_ITEMS.find((item) => item.id === tab);
  if (!def) return false;
  if (def.anyOfPermissions.length === 0) return true;
  return def.anyOfPermissions.some((p) => hasPermission(p));
}

export function buildAdminNavGroups(
  hasPermission: (perm: AdminPermission) => boolean,
  counts: AdminNavBadgeCounts
): ResolvedAdminNavGroup[] {
  return ADMIN_NAV_GROUPS.map((group) => {
    const items: ResolvedAdminNavItem[] = ADMIN_NAV_ITEMS.filter(
      (item) => item.groupId === group.id && canAccessAdminTab(item.id, hasPermission)
    ).map((item) => {
      const rawCount = item.countKey ? counts[item.countKey] : null;
      const count = typeof rawCount === 'number' && rawCount > 0 ? rawCount : null;
      return { ...item, count };
    });

    const alertTotal = items.reduce(
      (sum, item) => sum + (item.isAlertCount && item.count ? item.count : 0),
      0
    );

    return { ...group, items, alertTotal };
  }).filter((group) => group.items.length > 0);
}

export function resolveAuthorizedAdminTab(
  requestedTab: AdminTab,
  hasPermission: (perm: AdminPermission) => boolean
): AdminTab {
  if (canAccessAdminTab(requestedTab, hasPermission)) {
    return requestedTab;
  }
  const firstAllowed = ADMIN_NAV_ITEMS.find((item) => canAccessAdminTab(item.id, hasPermission));
  return firstAllowed ? firstAllowed.id : 'dashboard';
}

export interface AdminBreadcrumbSegment {
  label: string;
  tab?: AdminTab;
  isCurrent?: boolean;
}

export function buildAdminBreadcrumbs(
  activeTab: AdminTab,
  selectedWorkshopName?: string | null
): AdminBreadcrumbSegment[] {
  const item = ADMIN_NAV_ITEMS.find((i) => i.id === activeTab);
  const group = item ? ADMIN_NAV_GROUPS.find((g) => g.id === item.groupId) : undefined;

  const segments: AdminBreadcrumbSegment[] = [{ label: 'الإدارة العليا', tab: 'dashboard' }];

  if (selectedWorkshopName) {
    segments.push({ label: 'إدارة الورش', tab: 'shops' });
    segments.push({ label: selectedWorkshopName, isCurrent: true });
    return segments;
  }

  if (group && activeTab !== 'dashboard') {
    segments.push({ label: group.title });
  }

  if (item) {
    segments.push({ label: item.label, isCurrent: true });
  }

  return segments;
}

export function getAdminTabMeta(tab: AdminTab): AdminNavItemDef {
  return (
    ADMIN_NAV_ITEMS.find((item) => item.id === tab) || ADMIN_NAV_ITEMS[0]
  );
}

export type AdminSearchCategory =
  | 'workshops'
  | 'subscriptions'
  | 'workshop_users'
  | 'admin_accounts'
  | 'finance_entries'
  | 'support_tickets'
  | 'audit_logs';

export interface AdminSearchResultItem {
  id: string;
  category: AdminSearchCategory;
  title: string;
  subtitle: string;
  badge?: string;
  targetTab: AdminTab;
  entityId: string;
}

export interface AdminSearchDataset {
  shops: TailorShop[];
  registeredAccounts: RegisteredAccount[];
  adminAccounts: AdminAccount[];
  financeLedger: FinanceLedgerEntry[];
  supportTickets: SupportTicket[];
  auditLogs: AdminActionLog[];
}

export const ADMIN_SEARCH_CATEGORY_LABELS: Record<AdminSearchCategory, string> = {
  workshops: 'الورش',
  subscriptions: 'الاشتراكات',
  workshop_users: 'حسابات الورش',
  admin_accounts: 'الإداريون',
  finance_entries: 'القيود المالية',
  support_tickets: 'تذاكر الدعم',
  audit_logs: 'سجل التدقيق'
};

export function searchAdminEntities(
  rawQuery: string,
  data: AdminSearchDataset,
  hasPermission: (perm: AdminPermission) => boolean,
  maxPerCategory = 5
): AdminSearchResultItem[] {
  const q = rawQuery.trim().toLowerCase();
  if (!q) return [];

  const results: AdminSearchResultItem[] = [];

  // 1. Workshops
  if (hasPermission('VIEW_WORKSHOPS')) {
    data.shops
      .filter((s) =>
        s.name.toLowerCase().includes(q) ||
        s.id.toLowerCase().includes(q) ||
        (s.ownerName || '').toLowerCase().includes(q) ||
        (s.city || '').toLowerCase().includes(q) ||
        (s.phone || '').toLowerCase().includes(q) ||
        (s.username || '').toLowerCase().includes(q)
      )
      .slice(0, maxPerCategory)
      .forEach((s) => {
        results.push({
          id: `shop:${s.id}`,
          category: 'workshops',
          title: s.name,
          subtitle: `${s.ownerName || '—'} · ${s.city || 'الرياض'} · ${s.phone || s.id}`,
          badge: s.planName || s.planId,
          targetTab: 'shops',
          entityId: s.id
        });
      });
  }

  // 2. Subscriptions (matches plan name, plan id, end date, or workshop name when subscription access exists)
  if (hasPermission('MANAGE_SUBSCRIPTIONS') || hasPermission('VIEW_WORKSHOPS')) {
    data.shops
      .filter((s) =>
        (s.planName || '').toLowerCase().includes(q) ||
        (s.planId || '').toLowerCase().includes(q) ||
        (s.subscriptionEndDate || '').toLowerCase().includes(q) ||
        (q.includes('تجريب') && Boolean(s.isTrial))
      )
      .slice(0, maxPerCategory)
      .forEach((s) => {
        results.push({
          id: `sub:${s.id}`,
          category: 'subscriptions',
          title: `اشتراك: ${s.name}`,
          subtitle: `الباقة: ${s.planName || s.planId} · ينتهي: ${s.subscriptionEndDate}`,
          badge: s.isTrial ? 'تجريبي' : s.autoRenew ? 'تجديد تلقائي' : 'يدوي',
          targetTab: 'subscriptions',
          entityId: s.id
        });
      });
  }

  // 3. Workshop Staff Users
  if (hasPermission('VIEW_USERS')) {
    data.registeredAccounts
      .filter((u) =>
        u.name.toLowerCase().includes(q) ||
        u.username.toLowerCase().includes(q) ||
        (u.phone || '').toLowerCase().includes(q) ||
        (u.email || '').toLowerCase().includes(q) ||
        (u.shopId || '').toLowerCase().includes(q)
      )
      .slice(0, maxPerCategory)
      .forEach((u) => {
        results.push({
          id: `user:${u.id}`,
          category: 'workshop_users',
          title: u.name,
          subtitle: `@${u.username} · ${u.phone || u.email || '—'}`,
          badge: u.role === 'owner' ? 'مالك ورشة' : u.role === 'tailor' ? 'خياط' : 'استقبال',
          targetTab: 'users',
          entityId: u.id
        });
      });
  }

  // 4. Admin Accounts
  if (hasPermission('MANAGE_ADMINS') || hasPermission('MANAGE_SETTINGS')) {
    data.adminAccounts
      .filter((a) =>
        a.name.toLowerCase().includes(q) ||
        a.username.toLowerCase().includes(q) ||
        (a.email || '').toLowerCase().includes(q) ||
        a.role.toLowerCase().includes(q)
      )
      .slice(0, maxPerCategory)
      .forEach((a) => {
        results.push({
          id: `admin:${a.id}`,
          category: 'admin_accounts',
          title: a.name,
          subtitle: `@${a.username} · ${a.email || '—'} · ${a.permissions.length} صلاحية`,
          badge: a.isActive ? 'نشط' : 'معطل',
          targetTab: 'admins',
          entityId: a.id
        });
      });
  }

  // 5. Finance Ledger Entries
  if (hasPermission('MANAGE_FINANCE') || hasPermission('MANAGE_SUBSCRIPTIONS')) {
    data.financeLedger
      .filter((f) =>
        f.invoiceNumber.toLowerCase().includes(q) ||
        f.workshopName.toLowerCase().includes(q) ||
        (f.referenceCode || '').toLowerCase().includes(q) ||
        (f.reason || '').toLowerCase().includes(q)
      )
      .slice(0, maxPerCategory)
      .forEach((f) => {
        results.push({
          id: `fin:${f.id}`,
          category: 'finance_entries',
          title: `${f.invoiceNumber} — ${f.workshopName}`,
          subtitle: `${f.netAmount.toLocaleString()} ر.س · ${f.recordedAt.slice(0, 10)}`,
          badge: f.paymentStatus === 'confirmed' ? 'محصّل' : f.paymentStatus === 'pending' ? 'مستحق' : 'متوقع',
          targetTab: 'finance',
          entityId: f.id
        });
      });
  }

  // 6. Support Tickets
  if (hasPermission('MANAGE_SUPPORT') || hasPermission('VIEW_WORKSHOPS')) {
    data.supportTickets
      .filter((t) =>
        t.ticketNumber.toLowerCase().includes(q) ||
        t.subject.toLowerCase().includes(q) ||
        (t.workshopName || '').toLowerCase().includes(q) ||
        (t.description || '').toLowerCase().includes(q)
      )
      .slice(0, maxPerCategory)
      .forEach((t) => {
        results.push({
          id: `ticket:${t.id}`,
          category: 'support_tickets',
          title: `${t.ticketNumber} · ${t.subject}`,
          subtitle: t.workshopName || 'تذكرة عامة على المنصة',
          badge: t.status === 'open' ? 'مفتوحة' : t.status === 'in_progress' ? 'قيد المعالجة' : t.status === 'resolved' ? 'تم الحل' : 'مغلقة',
          targetTab: 'support',
          entityId: t.id
        });
      });
  }

  // 7. Audit Logs
  if (hasPermission('VIEW_LOGS')) {
    data.auditLogs
      .filter((l) =>
        l.action.toLowerCase().includes(q) ||
        l.targetShopName.toLowerCase().includes(q) ||
        (l.details || '').toLowerCase().includes(q) ||
        (l.adminUser || '').toLowerCase().includes(q)
      )
      .slice(0, maxPerCategory)
      .forEach((l) => {
        results.push({
          id: `log:${l.id}`,
          category: 'audit_logs',
          title: `${l.action} — ${l.targetShopName}`,
          subtitle: `${l.adminUser || 'الإدارة'} · ${l.timestamp}`,
          targetTab: 'logs',
          entityId: l.id
        });
      });
  }

  return results;
}
