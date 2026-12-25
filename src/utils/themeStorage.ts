import { dispatchLocalWorkshopMutation } from './syncEvents';
import { scheduleMirrorKey } from './unifiedStorageAdapter';

export type AppTheme = 'light' | 'dark' | 'system';

export interface WorkshopPreferences {
  theme: AppTheme;                 // الوضع النهاري أو الليلي أو التلقائي
  largeFont: boolean;              // تكبير الخطوط لسهولة القراءة
  measurementUnit: 'inch' | 'cm';  // وحدة القياس
  printLogo: boolean;              // طباعة الشعار على السندات
  alertDaysBeforeDelivery: number; // تنبيهات التسليم المسبقة
  receiptTerms: string;            // الشروط المطبوعة أسفل السند
}

const PREFS_KEY = 'workshop_simple_prefs_v3';
const PREFS_UPDATED_AT_KEY = 'workshop_simple_prefs_updated_at_v1';

export function getWorkshopPreferencesUpdatedAt(): string | null {
  try {
    if (typeof localStorage === 'undefined') return null;
    const v = localStorage.getItem(PREFS_UPDATED_AT_KEY);
    return v && v.trim() ? v.trim() : null;
  } catch {
    return null;
  }
}

export function setWorkshopPreferencesUpdatedAt(isoTimestamp?: string): void {
  try {
    if (typeof localStorage === 'undefined') return;
    const val = isoTimestamp || new Date().toISOString();
    localStorage.setItem(PREFS_UPDATED_AT_KEY, val);
    scheduleMirrorKey(PREFS_UPDATED_AT_KEY, val);
  } catch {
    // ignore storage errors
  }
}

export function getWorkshopPreferences(): WorkshopPreferences {
  if (typeof window === 'undefined') {
    return {
      theme: 'light',
      largeFont: false,
      measurementUnit: 'inch',
      printLogo: true,
      alertDaysBeforeDelivery: 1,
      receiptTerms: 'الاستلام خلال 30 يوماً من تاريخ الإشعار بالجاهزية.'
    };
  }

  try {
    const raw = localStorage.getItem(PREFS_KEY);
    const parsed = raw ? JSON.parse(raw) : {};
    return {
      theme: (parsed.theme === 'dark' || parsed.theme === 'light' || parsed.theme === 'system') ? parsed.theme : 'light',
      largeFont: parsed.largeFont ?? false,
      measurementUnit: parsed.measurementUnit || 'inch',
      printLogo: parsed.printLogo !== false,
      alertDaysBeforeDelivery: parsed.alertDaysBeforeDelivery ?? 1,
      receiptTerms: parsed.receiptTerms || 'الاستلام خلال 30 يوماً من تاريخ الإشعار بالجاهزية.'
    };
  } catch {
    return {
      theme: 'light',
      largeFont: false,
      measurementUnit: 'inch',
      printLogo: true,
      alertDaysBeforeDelivery: 1,
      receiptTerms: 'الاستلام خلال 30 يوماً من تاريخ الإشعار بالجاهزية.'
    };
  }
}

export function applyTheme(theme: AppTheme): void {
  if (typeof window === 'undefined') return;
  const root = document.documentElement;
  const isDark = 
    theme === 'dark' || 
    (theme === 'system' && window.matchMedia('(prefers-color-scheme: dark)').matches);

  if (isDark) {
    root.classList.add('dark');
  } else {
    root.classList.remove('dark');
  }
}

export function applyDisplaySettings(prefs: Pick<WorkshopPreferences, 'theme' | 'largeFont'>): void {
  if (typeof window === 'undefined') return;
  const root = document.documentElement;

  // Apply dark or light theme
  applyTheme(prefs.theme);

  // Large font mode
  if (prefs.largeFont) {
    root.classList.add('large-font-mode');
  } else {
    root.classList.remove('large-font-mode');
  }
}

export function saveWorkshopPreferences(
  prefs: Partial<WorkshopPreferences>,
  options?: { updatedAtOverride?: string }
): WorkshopPreferences {
  const current = getWorkshopPreferences();
  const updated: WorkshopPreferences = {
    ...current,
    ...prefs
  };

  if (typeof window !== 'undefined') {
    try {
      const serialized = JSON.stringify(updated);
      localStorage.setItem(PREFS_KEY, serialized);
      scheduleMirrorKey(PREFS_KEY, serialized);
    } catch {
      // ignore storage access/quota errors in restricted browsing contexts
    }
    setWorkshopPreferencesUpdatedAt(options?.updatedAtOverride);
    applyDisplaySettings(updated);
    window.dispatchEvent(new CustomEvent('workshopPrefsChange', { detail: updated }));
    dispatchLocalWorkshopMutation('settings');
  }

  return updated;
}

export function initTheme(): void {
  if (typeof window === 'undefined') return;
  let hasLoggedInUser = false;
  try {
    hasLoggedInUser = Boolean(localStorage.getItem('tailor_current_user_v2'));
  } catch {
    hasLoggedInUser = false;
  }
  if (!hasLoggedInUser) {
    document.documentElement.classList.remove('dark');
    return;
  }
  const prefs = getWorkshopPreferences();
  applyDisplaySettings(prefs);
}
