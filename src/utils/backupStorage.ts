/**
 * منظومة النسخ الاحتياطي واستعادة البيانات الشاملة لمنصة غُرزة
 */
import {
  getOrders,
  saveOrders,
  getClients,
  saveClients,
  getInventoryFabrics,
  saveInventoryFabrics,
} from './storage';
import { getShopProfile, saveShopProfile } from './authStorage';
import { getWorkshopAuditSessions, saveWorkshopAuditSessions } from './inventoryAuditStorage';
import { getWorkshopExpenses, saveWorkshopExpenses, WorkshopExpense } from './workshopExpensesStorage';
import { getWorkshopThobeMovements, saveWorkshopThobeMovements, ThobeStockMovement } from './thobeInventoryStorage';
import { getCustomYalakModels, replaceCustomYalakModels } from '../data/yalakModels';
import { getActiveCurrency, setActiveCurrency, CurrencyCode } from './currency';
import { getWorkshopPreferences, saveWorkshopPreferences, WorkshopPreferences } from './themeStorage';
import {
  TailorShop,
  Order,
  Client,
  InventoryFabric,
  InventoryAuditSession,
  YalakModelOption,
} from '../types';

export interface WorkshopBackupPackage {
  app: 'khayt_tailor_platform' | 'ghorzah_platform';
  version: '2.0.0' | '3.0.0';
  exportDate: string;
  shop: TailorShop | null;
  orders: Order[];
  clients: Client[];
  fabrics: InventoryFabric[];
  auditSessions?: InventoryAuditSession[];
  expenses?: WorkshopExpense[];
  movements?: ThobeStockMovement[];
  customYalakModels?: YalakModelOption[];
  currency?: CurrencyCode;
  preferences?: WorkshopPreferences;
  stats: {
    totalOrders: number;
    totalClients: number;
    totalFabrics: number;
    totalAuditSessions?: number;
    totalExpenses?: number;
    totalMovements?: number;
  };
}

/**
 * إنشاء وتحميل ملف النسخة الاحتياطية الكاملة للمشغل
 */
export function exportWorkshopBackupPackage(): { success: boolean; filename: string } {
  try {
    const shop = getShopProfile();
    const workshopId = shop?.id || 'shop-main';
    const orders = getOrders().filter((o) => (o.workshopId || 'shop-main') === workshopId);
    const clients = getClients().filter((c) => (c.workshopId || 'shop-main') === workshopId);
    const fabrics = getInventoryFabrics().filter((f) => (f.workshopId || 'shop-main') === workshopId);
    const auditSessions = getWorkshopAuditSessions(workshopId);
    const expenses = getWorkshopExpenses(workshopId);
    const movements = getWorkshopThobeMovements(workshopId);
    const customYalakModels = getCustomYalakModels(workshopId);
    const currency = getActiveCurrency();
    const preferences = getWorkshopPreferences();

    const backupData: WorkshopBackupPackage = {
      app: 'ghorzah_platform',
      version: '3.0.0',
      exportDate: new Date().toISOString(),
      shop,
      orders,
      clients,
      fabrics,
      auditSessions,
      expenses,
      movements,
      customYalakModels,
      currency,
      preferences,
      stats: {
        totalOrders: orders.length,
        totalClients: clients.length,
        totalFabrics: fabrics.length,
        totalAuditSessions: auditSessions.length,
        totalExpenses: expenses.length,
        totalMovements: movements.length,
      },
    };

    const dateStr = new Date().toISOString().slice(0, 10);
    const shopSlug = (shop?.name || 'مشغل_غرزة').trim().replace(/\s+/g, '_');
    const filename = `نسخة_احتياطية_غرزة_${shopSlug}_${dateStr}.json`;

    const jsonString = JSON.stringify(backupData, null, 2);
    const blob = new Blob([jsonString], { type: 'application/json;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);

    return { success: true, filename };
  } catch (err) {
    console.error('Failed to export backup package:', err);
    return { success: false, filename: '' };
  }
}

export interface BackupValidationResult {
  isValid: boolean;
  error?: string;
  data?: WorkshopBackupPackage;
}

/**
 * فحص سلامة وتوافق ملف النسخة الاحتياطية قبل الاستعادة
 */
export function validateBackupFileContent(jsonText: string): BackupValidationResult {
  try {
    const parsed = JSON.parse(jsonText);

    if (!parsed || typeof parsed !== 'object') {
      return { isValid: false, error: 'الملف لا يحتوي على بيانات صالحة بصيغة JSON' };
    }

    if (!Array.isArray(parsed.orders) || !Array.isArray(parsed.clients)) {
      return { isValid: false, error: 'هيكل الملف غير متوافق: مصفوفات الطلبات والعملاء مفقودة' };
    }

    if (
      parsed.orders.length > 10000 ||
      parsed.clients.length > 10000 ||
      (Array.isArray(parsed.fabrics) && parsed.fabrics.length > 10000)
    ) {
      return { isValid: false, error: 'حجم البيانات في الملف يتجاوز الحد المسموح للاستعادة (10,000 سجل).' };
    }

    const validOrders = parsed.orders.every((o: unknown) => o && typeof o === 'object' && typeof (o as any).id === 'string');
    const validClients = parsed.clients.every((c: unknown) => c && typeof c === 'object' && typeof (c as any).id === 'string');
    if (!validOrders || !validClients) {
      return { isValid: false, error: 'يوجد سجلات طلبات أو عملاء تالفة داخل الملف.' };
    }

    return {
      isValid: true,
      data: parsed as WorkshopBackupPackage,
    };
  } catch {
    return { isValid: false, error: 'تعذر قراءة الملف، تأكد من سلامة ملف الـ JSON' };
  }
}

/**
 * استعادة البيانات من النسخة الاحتياطية وتحديث مخازن البيانات مع حماية هوية المشغل وباقته
 */
export function restoreWorkshopBackupPackage(pkg: WorkshopBackupPackage): boolean {
  try {
    const currentShop = getShopProfile();
    const targetShopId = currentShop?.id || 'shop-main';

    if (pkg.shop && currentShop) {
      saveShopProfile({
        ...currentShop,
        name: typeof pkg.shop.name === 'string' && pkg.shop.name.trim() ? pkg.shop.name.trim() : currentShop.name,
        tagline: typeof pkg.shop.tagline === 'string' ? pkg.shop.tagline : currentShop.tagline,
        city: typeof pkg.shop.city === 'string' ? pkg.shop.city : currentShop.city,
        address: typeof pkg.shop.address === 'string' ? pkg.shop.address : currentShop.address,
        phone: typeof pkg.shop.phone === 'string' ? pkg.shop.phone : currentShop.phone,
        whatsapp: typeof pkg.shop.whatsapp === 'string' ? pkg.shop.whatsapp : currentShop.whatsapp,
        ownerName: typeof pkg.shop.ownerName === 'string' ? pkg.shop.ownerName : currentShop.ownerName,
        commercialReg: typeof pkg.shop.commercialReg === 'string' ? pkg.shop.commercialReg : currentShop.commercialReg,
        taxNumber: typeof pkg.shop.taxNumber === 'string' ? pkg.shop.taxNumber : currentShop.taxNumber,
        // Force preservation of tenant ID, subscription plan, expiry, and status
        id: targetShopId,
        workshopType: 'thobe',
        planId: currentShop.planId,
        planName: currentShop.planName,
        planDurationDays: currentShop.planDurationDays,
        subscriptionPeriod: currentShop.subscriptionPeriod,
        subscriptionStartDate: currentShop.subscriptionStartDate,
        subscriptionEndDate: currentShop.subscriptionEndDate,
        isTrial: currentShop.isTrial,
        isActive: currentShop.isActive,
        status: currentShop.status,
        suspensionReason: currentShop.suspensionReason,
      });
    }
    if (Array.isArray(pkg.orders)) {
      const otherOrders = getOrders().filter((o) => (o.workshopId || 'shop-main') !== targetShopId);
      saveOrders(
        [...otherOrders, ...pkg.orders.map((o) => ({ ...o, workshopId: targetShopId }))],
        { skipProductTypeGate: true }
      );
    }
    if (Array.isArray(pkg.clients)) {
      const otherClients = getClients().filter((c) => (c.workshopId || 'shop-main') !== targetShopId);
      saveClients([...otherClients, ...pkg.clients.map((c) => ({ ...c, workshopId: targetShopId }))]);
    }
    if (Array.isArray(pkg.fabrics)) {
      const otherFabrics = getInventoryFabrics().filter((f) => (f.workshopId || 'shop-main') !== targetShopId);
      saveInventoryFabrics([...otherFabrics, ...pkg.fabrics.map((f) => ({ ...f, workshopId: targetShopId }))]);
    }
    if (Array.isArray(pkg.auditSessions)) {
      saveWorkshopAuditSessions(targetShopId, pkg.auditSessions.map((a) => ({ ...a, workshopId: targetShopId })));
    }
    if (Array.isArray(pkg.expenses)) {
      saveWorkshopExpenses(targetShopId, pkg.expenses.map((e) => ({ ...e, workshopId: targetShopId })));
    }
    if (Array.isArray(pkg.movements)) {
      saveWorkshopThobeMovements(targetShopId, pkg.movements.map((m) => ({ ...m, workshopId: targetShopId })));
    }
    if (Array.isArray(pkg.customYalakModels)) {
      replaceCustomYalakModels(targetShopId, pkg.customYalakModels);
    }
    if (pkg.currency && (pkg.currency === 'YER' || pkg.currency === 'SAR' || pkg.currency === 'USD')) {
      setActiveCurrency(pkg.currency);
    }
    if (pkg.preferences && typeof pkg.preferences === 'object') {
      saveWorkshopPreferences(pkg.preferences);
    }

    window.dispatchEvent(new CustomEvent('workshopDataRestored'));
    window.dispatchEvent(new Event('inventoryUpdated'));
    window.dispatchEvent(new CustomEvent('expensesUpdated', { detail: { workshopId: targetShopId } }));
    window.dispatchEvent(new Event('storage'));

    return true;
  } catch (err) {
    console.error('Failed to restore backup package:', err);
    return false;
  }
}
