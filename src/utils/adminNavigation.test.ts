import test from 'node:test';
import assert from 'node:assert/strict';
import {
  ADMIN_NAV_ITEMS,
  buildAdminBreadcrumbs,
  buildAdminNavGroups,
  canAccessAdminTab,
  resolveAuthorizedAdminTab,
  searchAdminEntities,
  type AdminNavBadgeCounts,
  type AdminSearchDataset
} from './adminNavigation';
import { ALL_ADMIN_PERMISSIONS, ROLE_DEFAULT_PERMISSIONS } from './rbacSecurity';
import type { AdminPermission } from '../types';

const SAMPLE_COUNTS: AdminNavBadgeCounts = {
  shops: 12,
  urgentSubscriptions: 3,
  financeEntries: 8,
  users: 24,
  admins: 4,
  orders: 150,
  fabrics: 45,
  openTickets: 2,
  openErrors: 1,
  unresolvedAlerts: 5,
  auditLogs: 40
};

const SAMPLE_DATASET: AdminSearchDataset = {
  shops: [
    {
      id: 'shop-riyadh-1',
      name: 'دار الأصالة للخياطة',
      ownerName: 'أحمد العتيبي',
      city: 'الرياض',
      phone: '0551234567',
      planId: 'pro_yearly',
      planName: 'الباقة الاحترافية السنوية',
      subscriptionStartDate: '2026-01-01',
      subscriptionEndDate: '2026-12-31',
      isActive: true,
      autoRenew: true
    } as any
  ],
  registeredAccounts: [
    {
      id: 'usr-1',
      name: 'سعد الخياط',
      username: 'saad_tailor',
      role: 'tailor',
      phone: '0509988776',
      shopId: 'shop-riyadh-1',
      isActive: true
    } as any
  ],
  adminAccounts: [
    {
      id: 'adm-1',
      name: 'فهد المشرف',
      username: 'fahad_admin',
      email: 'fahad@ghurza.sa',
      role: 'ADMIN',
      permissions: ROLE_DEFAULT_PERMISSIONS.ADMIN,
      isActive: true
    } as any
  ],
  financeLedger: [
    {
      id: 'fin-1',
      invoiceNumber: 'INV-2026-009',
      workshopId: 'shop-riyadh-1',
      workshopName: 'دار الأصالة للخياطة',
      type: 'renewal',
      paymentStatus: 'confirmed',
      grossAmount: 1500,
      discountAmount: 0,
      netAmount: 1500,
      paymentMethod: 'bank_transfer',
      recordedAt: '2026-03-10T10:00:00Z'
    } as any
  ],
  supportTickets: [
    {
      id: 'tkt-1',
      ticketNumber: 'TKT-104',
      workshopId: 'shop-riyadh-1',
      workshopName: 'دار الأصالة للخياطة',
      subject: 'مشكلة طباعة فاتورة الثوب',
      description: 'لا تظهر الهوامش في الطباعة الحرارية',
      category: 'technical',
      priority: 'high',
      status: 'open',
      replies: [],
      createdAt: '2026-03-11T10:00:00Z',
      updatedAt: '2026-03-11T10:00:00Z'
    } as any
  ],
  auditLogs: [
    {
      id: 'log-1',
      action: 'تمديد اشتراك',
      targetShopId: 'shop-riyadh-1',
      targetShopName: 'دار الأصالة للخياطة',
      details: 'تم التمديد 30 يوماً',
      adminUser: 'فهد المشرف',
      timestamp: '2026-03-12 12:00'
    }
  ]
};

test('SUPER_ADMIN sees all 16 navigation items organized cleanly across 6 collapsible groups', () => {
  const hasPerm = (p: AdminPermission) => ALL_ADMIN_PERMISSIONS.includes(p);
  const groups = buildAdminNavGroups(hasPerm, SAMPLE_COUNTS);

  assert.equal(groups.length, 6);
  const totalItems = groups.reduce((sum, g) => sum + g.items.length, 0);
  assert.equal(totalItems, ADMIN_NAV_ITEMS.length);

  // Verify group alert rollups only sum alert counts, not passive directory totals
  const commandGroup = groups.find((g) => g.id === 'command');
  assert.ok(commandGroup);
  assert.equal(commandGroup.alertTotal, SAMPLE_COUNTS.unresolvedAlerts);

  const workshopsGroup = groups.find((g) => g.id === 'workshops_ops');
  assert.ok(workshopsGroup);
  assert.equal(workshopsGroup.alertTotal, 0);
});

test('STAFF role sees permitted operational/monitoring tabs and cannot see security settings, global settings, finance, or admins', () => {
  const staffPerms = new Set<AdminPermission>(ROLE_DEFAULT_PERMISSIONS.STAFF);
  const hasPerm = (p: AdminPermission) => staffPerms.has(p);

  assert.equal(canAccessAdminTab('dashboard', hasPerm), true);
  assert.equal(canAccessAdminTab('shops', hasPerm), true);
  assert.equal(canAccessAdminTab('monitoring', hasPerm), true);
  assert.equal(canAccessAdminTab('logs', hasPerm), true);
  assert.equal(canAccessAdminTab('settings', hasPerm), false);
  assert.equal(canAccessAdminTab('global_settings', hasPerm), false);
  assert.equal(canAccessAdminTab('finance', hasPerm), false);
  assert.equal(canAccessAdminTab('admins', hasPerm), false);

  // Attempting to visit an unauthorized tab safely resolves to dashboard
  assert.equal(resolveAuthorizedAdminTab('settings', hasPerm), 'dashboard');
  assert.equal(resolveAuthorizedAdminTab('finance', hasPerm), 'dashboard');
  assert.equal(resolveAuthorizedAdminTab('admins', hasPerm), 'dashboard');

  const groups = buildAdminNavGroups(hasPerm, SAMPLE_COUNTS);
  const allVisibleIds = groups.flatMap((g) => g.items.map((i) => i.id));
  assert.equal(allVisibleIds.includes('settings'), false);
  assert.equal(allVisibleIds.includes('global_settings'), false);
  assert.equal(allVisibleIds.includes('finance'), false);
  assert.equal(allVisibleIds.includes('admins'), false);
});

test('Read-only Support Agent only sees permitted groups with no empty groups', () => {
  const supportOnly = new Set<AdminPermission>(['MANAGE_SUPPORT']);
  const hasPerm = (p: AdminPermission) => supportOnly.has(p);

  const groups = buildAdminNavGroups(hasPerm, SAMPLE_COUNTS);
  const groupIds = groups.map((g) => g.id);
  assert.deepEqual(groupIds, ['command', 'features_support']);
  assert.equal(groups.every((g) => g.items.length > 0), true);
});

test('Breadcrumbs clearly reflect group hierarchy and workshop detail drill-down', () => {
  const subCrumbs = buildAdminBreadcrumbs('subscriptions');
  assert.deepEqual(
    subCrumbs.map((c) => c.label),
    ['الإدارة العليا', 'الاشتراكات والمالية', 'الاشتراكات والتجديد']
  );

  const detailCrumbs = buildAdminBreadcrumbs('shops', 'دار الأصالة للخياطة');
  assert.deepEqual(
    detailCrumbs.map((c) => c.label),
    ['الإدارة العليا', 'إدارة الورش', 'دار الأصالة للخياطة']
  );
  assert.equal(detailCrumbs[1].tab, 'shops');
  assert.equal(detailCrumbs[2].isCurrent, true);
});

test('Unified global search categorizes matches and strictly enforces RBAC', () => {
  const superHas = () => true;
  const superResults = searchAdminEntities('الأصالة', SAMPLE_DATASET, superHas);
  const categories = new Set(superResults.map((r) => r.category));
  assert.equal(categories.has('workshops'), true);
  assert.equal(categories.has('finance_entries'), true);
  assert.equal(categories.has('support_tickets'), true);
  assert.equal(categories.has('audit_logs'), true);

  // Search by invoice number
  const invResults = searchAdminEntities('INV-2026', SAMPLE_DATASET, superHas);
  assert.equal(invResults.length, 1);
  assert.equal(invResults[0].category, 'finance_entries');

  // Search by admin username
  const adminResults = searchAdminEntities('fahad_admin', SAMPLE_DATASET, superHas);
  assert.equal(adminResults.length, 1);
  assert.equal(adminResults[0].category, 'admin_accounts');
  assert.equal(adminResults[0].targetTab, 'admins');

  // Restricted user without finance or audit logs cannot see finance or audit log results
  const limitedHas = (p: AdminPermission) => p === 'VIEW_WORKSHOPS';
  const limitedResults = searchAdminEntities('الأصالة', SAMPLE_DATASET, limitedHas);
  assert.equal(limitedResults.some((r) => r.category === 'finance_entries'), false);
  assert.equal(limitedResults.some((r) => r.category === 'audit_logs'), false);
  assert.equal(limitedResults.some((r) => r.category === 'workshops'), true);
});

test('ADMIN role can access global_settings (إعدادات المنصة) and resolves without redirect', () => {
  const adminPerms = new Set<AdminPermission>(ROLE_DEFAULT_PERMISSIONS.ADMIN);
  const hasPerm = (p: AdminPermission) => adminPerms.has(p);

  assert.equal(canAccessAdminTab('global_settings', hasPerm), true);
  assert.equal(resolveAuthorizedAdminTab('global_settings', hasPerm), 'global_settings');
});

test('normalizeGlobalPlatformSettings always hydrates complete safe defaults when settings are null or partial', async () => {
  const { normalizeGlobalPlatformSettings, DEFAULT_GLOBAL_PLATFORM_SETTINGS } = await import(
    '../services/adminControlApi'
  );

  const fromNull = normalizeGlobalPlatformSettings(null);
  assert.equal(fromNull.platformName, DEFAULT_GLOBAL_PLATFORM_SETTINGS.platformName);
  assert.equal(fromNull.allowPublicRegistration, false);
  assert.equal(fromNull.defaultFeatures.thobeCustomizer, true);
  assert.equal(fromNull.defaultProductTypes.thobe, true);

  const fromPartial = normalizeGlobalPlatformSettings({
    platformName: 'غُرزة الملكية',
    defaultTrialDays: 999,
    defaultProductTypes: { thobe: false, yalak: false, shirt: false, pants: false, suit: false }
  });
  assert.equal(fromPartial.platformName, 'غُرزة الملكية');
  assert.equal(fromPartial.defaultTrialDays, 90);
  // At least one garment type stays enabled
  assert.equal(fromPartial.defaultProductTypes.thobe, true);
});

