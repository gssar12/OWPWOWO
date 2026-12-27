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
  } catch {
    // Ignore storage access errors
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
  } catch {
    // Ignore storage access errors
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

function toSafeFiniteNumber(value: number | undefined | null): number {
  return typeof value === 'number' && Number.isFinite(value) ? value : 0;
}

/** Formats integer/count values consistently using crisp Western numerals (`en-US`). */
export function formatCount(value: number | undefined | null): string {
  const val = Math.round(toSafeFiniteNumber(value));
  return val.toLocaleString('en-US');
}

/** Formats numeric quantities/measurements consistently using Western numerals (`en-US`). */
export function formatNumber(
  value: number | undefined | null,
  maximumFractionDigits = 2
): string {
  const val = toSafeFiniteNumber(value);
  return val.toLocaleString('en-US', {
    minimumFractionDigits: 0,
    maximumFractionDigits: Math.max(0, maximumFractionDigits),
  });
}

/** Returns separate formatted number and currency symbol for baseline-aligned KPI layouts. */
export function formatMoneyParts(
  amount: number | undefined | null,
  codeOrSymbol?: CurrencyCode | string
): { formattedNumber: string; symbol: string } {
  const val = toSafeFiniteNumber(amount);
  let sym: string;
  if (codeOrSymbol && (codeOrSymbol === 'YER' || codeOrSymbol === 'SAR' || codeOrSymbol === 'USD')) {
    sym = CURRENCIES[codeOrSymbol].symbol;
  } else if (typeof codeOrSymbol === 'string' && codeOrSymbol.trim()) {
    sym = codeOrSymbol.trim();
  } else {
    const curr = getActiveCurrency();
    sym = CURRENCIES[curr]?.symbol || 'ر.ي';
  }
  return {
    formattedNumber: val.toLocaleString('en-US', {
      minimumFractionDigits: 0,
      maximumFractionDigits: 2,
    }),
    symbol: sym,
  };
}

/** Formats currency amount + symbol separated by a non-breaking space using crisp Western numerals. */
export function formatMoney(amount: number | undefined | null, codeOrSymbol?: CurrencyCode | string): string {
  const { formattedNumber, symbol } = formatMoneyParts(amount, codeOrSymbol);
  return `${formattedNumber}\u00A0${symbol}`;
}
