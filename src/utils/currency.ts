import { dispatchLocalWorkshopMutation } from './syncEvents';
import { scheduleMirrorKey } from './unifiedStorageAdapter';

export type CurrencyCode = 'YER' | 'SAR' | 'USD';

export interface CurrencyInfo {
  code: CurrencyCode;
  name: string;
  symbol: string;
  flag: string;
}

export const CURRENCIES: Record<CurrencyCode, CurrencyInfo> = {
  YER: { code: 'YER', name: 'ريال يمني', symbol: 'ر.ي', flag: 'YE' },
  SAR: { code: 'SAR', name: 'ريال سعودي', symbol: 'ر.س', flag: 'SA' },
  USD: { code: 'USD', name: 'دولار أمريكي', symbol: '$', flag: 'US' },
};

const STORAGE_KEY_CURRENCY = 'tailor_app_currency_v1';

let memoryCurrency: CurrencyCode = 'YER';

export function getActiveCurrency(): CurrencyCode {
  try {
    if (typeof localStorage !== 'undefined') {
      const saved = localStorage.getItem(STORAGE_KEY_CURRENCY);
      if (saved && (saved === 'YER' || saved === 'SAR' || saved === 'USD')) {
        return saved as CurrencyCode;
      }
    }
  } catch (e) {
    // Ignore error
  }
  return memoryCurrency;
}

export function setActiveCurrency(currency: CurrencyCode): void {
  memoryCurrency = currency;
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(STORAGE_KEY_CURRENCY, currency);
      scheduleMirrorKey(STORAGE_KEY_CURRENCY, currency);
    }
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('currencyChange', { detail: currency }));
      dispatchLocalWorkshopMutation('settings');
    }
  } catch (e) {
    // Ignore error
  }
}

export function getCurrencySymbol(code?: CurrencyCode): string {
  const current = code || getActiveCurrency();
  return CURRENCIES[current]?.symbol || 'ر.ي';
}

export function getCurrencyName(code?: CurrencyCode): string {
  const current = code || getActiveCurrency();
  return CURRENCIES[current]?.name || 'ريال يمني';
}

export function formatMoney(amount: number | undefined | null, code?: CurrencyCode): string {
  const val = typeof amount === 'number' && !isNaN(amount) ? amount : 0;
  const curr = code || getActiveCurrency();
  const sym = CURRENCIES[curr]?.symbol || 'ر.ي';
  return `${val.toLocaleString('en-US')} ${sym}`;
}
