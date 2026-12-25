import { 
  LayoutGrid, 
  ClipboardList, 
  Users, 
  Package, 
  Scissors, 
  Wallet, 
  BarChart3, 
  Settings,
  Truck,
  RotateCcw,
  FileText,
  History,
  GraduationCap,
  LucideIcon
} from 'lucide-react';
import { WorkshopType, AppTab, ThobeTab, TailorShop, SimulationSession } from '../types';

export const ALLOWED_THOBE_TABS: readonly ThobeTab[] = [
  'dashboard',
  'orders',
  'yalak',
  'graduation',
  'clients',
  'inventory',
  'suppliers',
  'returns',
  'tailorDeliveries',
  'invoices',
  'activity',
  'customizer',
  'accounts',
  'reports',
  'settings',
  'admin'
] as const;

export interface WorkshopNavItem {
  id: AppTab;
  label: string;
  shortLabel?: string;
  icon: LucideIcon;
  badgeType?: 'urgent' | 'lowStock';
  group?: 'tailoring' | 'finance';
  description: string;
}

/**
 * Resolves the effective WorkshopType as 'thobe'.
 */
export const resolveWorkshopType = (
  _shop?: TailorShop | null,
  _simulationSession?: SimulationSession | null
): WorkshopType => {
  return 'thobe';
};

/**
 * Gets all allowed tabs for the workshop.
 */
export const getAllowedTabsForWorkshop = (_type: WorkshopType = 'thobe'): readonly AppTab[] => {
  return ALLOWED_THOBE_TABS;
};

/**
 * Validates whether a tab is permitted for the workshop.
 */
export const isTabAllowedForWorkshop = (
  tab: string | undefined | null,
  _type: WorkshopType = 'thobe'
): boolean => {
  if (!tab) return false;
  if (tab === 'admin') return true;
  return (ALLOWED_THOBE_TABS as readonly string[]).includes(tab);
};

/**
 * Navigation items configuration for Thobe workshops.
 */
export const THOBE_NAV_ITEMS: WorkshopNavItem[] = [
  {
    id: 'dashboard',
    label: 'الرئيسية',
    icon: LayoutGrid,
    description: 'ملخص المشغل والطلبات الجارية'
  },
  {
    id: 'orders',
    label: 'الطلبات',
    shortLabel: 'الطلبات',
    icon: ClipboardList,
    badgeType: 'urgent',
    description: 'متابعة كافة طلبات التفصيل'
  },
  {
    id: 'clients',
    label: 'العملاء',
    shortLabel: 'العملاء',
    icon: Users,
    description: 'سجل العملاء والمقاسات'
  },
  {
    id: 'inventory',
    label: 'الأقمشة',
    shortLabel: 'الأقمشة',
    icon: Package,
    badgeType: 'lowStock',
    description: 'المخزون وتنبيهات النفاد'
  },
  {
    id: 'graduation',
    label: 'طلبات لبس التخرج',
    shortLabel: 'التخرج',
    icon: GraduationCap,
    description: 'إدارة أطقم التخرج ومقاسات الخريجين وتطريز الأوشحة'
  },
  {
    id: 'customizer',
    label: 'المخصص البصري',
    shortLabel: 'التصميم',
    icon: Scissors,
    group: 'tailoring',
    description: 'معاينة الياقات والكبكات والتفصيل'
  },
  {
    id: 'suppliers',
    label: 'الموردون والمشتريات',
    shortLabel: 'الموردون',
    icon: Truck,
    group: 'tailoring',
    description: 'دليل الموردين وأوامر شراء الأقمشة'
  },
  {
    id: 'tailorDeliveries',
    label: 'تسليمات الخياطين',
    shortLabel: 'الخياطون',
    icon: Scissors,
    group: 'tailoring',
    description: 'إسناد الطلبات ومتابعة التنفيذ ورواتب الخياطين'
  },
  {
    id: 'invoices',
    label: 'فواتير المبيعات',
    shortLabel: 'الفواتير',
    icon: FileText,
    group: 'finance',
    description: 'فواتير الطلبات ونقطة البيع وسندات القبض'
  },
  {
    id: 'returns',
    label: 'الإرجاع والمرتجعات',
    shortLabel: 'الإرجاع',
    icon: RotateCcw,
    group: 'finance',
    description: 'توثيق الاسترداد والاستبدال ومرتجعات الأقمشة'
  },
  {
    id: 'activity',
    label: 'سجل النشاط',
    shortLabel: 'النشاط',
    icon: History,
    group: 'finance',
    description: 'السجل الزمني للإجراءات والأحداث الفعلية'
  },
  {
    id: 'accounts',
    label: 'الحسابات والسندات',
    shortLabel: 'الحسابات',
    icon: Wallet,
    group: 'finance',
    description: 'المدفوعات والمصروفات والذمم'
  },
  {
    id: 'reports',
    label: 'التقارير المالية',
    shortLabel: 'التقارير',
    icon: BarChart3,
    group: 'finance',
    description: 'ملخص المبيعات والأداء'
  },
  {
    id: 'settings',
    label: 'إعدادات المشغل',
    shortLabel: 'الإعدادات',
    icon: Settings,
    group: 'finance',
    description: 'المظهر والعملة ووحدة القياس'
  }
];

/**
 * Retrieves the navigation items for the workshop.
 */
export const getNavItemsForWorkshop = (_type: WorkshopType = 'thobe'): WorkshopNavItem[] => {
  return THOBE_NAV_ITEMS;
};

/**
 * Returns a user-friendly label for any tab in Arabic.
 */
export const getTabDisplayLabel = (tab: AppTab, _type: WorkshopType = 'thobe'): string => {
  const found = THOBE_NAV_ITEMS.find(i => i.id === tab);
  if (found) return found.label;
  if (tab === 'yalak') return 'تفصيل اليلقات';
  if (tab === 'graduation') return 'طلبات لبس التخرج';
  if (tab === 'suppliers') return 'الموردون والمشتريات';
  if (tab === 'returns') return 'الإرجاع والمرتجعات';
  if (tab === 'tailorDeliveries') return 'تسليمات الخياطين';
  if (tab === 'invoices') return 'فواتير المبيعات';
  if (tab === 'activity') return 'سجل النشاط';
  if (tab === 'customizer') return 'المخصص البصري';
  if (tab === 'accounts') return 'الحسابات';
  if (tab === 'reports') return 'التقارير';
  if (tab === 'settings') return 'الإعدادات';
  if (tab === 'admin') return 'الإدارة العليا';
  return tab;
};
