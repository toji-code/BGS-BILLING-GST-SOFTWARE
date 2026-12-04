import { ForeignCurrencyConfig, SettingsMap } from '../types/settings';
import { DEFAULT_FOREIGN_CURRENCIES } from '../store/settings.store';

export interface BaseCurrencyOption {
  code: string;
  symbol: string;
  name: string;
  numberSystem: 'indian' | 'international';
}

export const BASE_CURRENCY_OPTIONS: BaseCurrencyOption[] = [
  { code: 'INR', symbol: '₹', name: 'Indian Rupee (INR)', numberSystem: 'indian' },
  { code: 'USD', symbol: '$', name: 'US Dollar (USD)', numberSystem: 'international' },
  { code: 'EUR', symbol: '€', name: 'Euro (EUR)', numberSystem: 'international' },
  { code: 'GBP', symbol: '£', name: 'British Pound (GBP)', numberSystem: 'international' },
  { code: 'AED', symbol: 'د.إ', name: 'UAE Dirham (AED)', numberSystem: 'international' },
  { code: 'SGD', symbol: 'S$', name: 'Singapore Dollar (SGD)', numberSystem: 'international' },
];

export function parseForeignCurrencies(rawJson?: string): ForeignCurrencyConfig[] {
  if (!rawJson) return DEFAULT_FOREIGN_CURRENCIES;
  try {
    const parsed = JSON.parse(rawJson);
    if (Array.isArray(parsed) && parsed.length > 0) {
      return parsed;
    }
  } catch {
    // ignore malformed json
  }
  return DEFAULT_FOREIGN_CURRENCIES;
}

export function getActiveCurrenciesList(settings: SettingsMap): ForeignCurrencyConfig[] {
  return parseForeignCurrencies(settings.currency_rates_json).filter((c) => c.isActive !== false);
}

export function getBaseCurrencyMeta(settings: SettingsMap): {
  code: string;
  symbol: string;
  decimals: number;
  locale: string;
} {
  const code = String(settings.currency_base_code || 'INR').toUpperCase();
  const matched = BASE_CURRENCY_OPTIONS.find((b) => b.code === code);
  const symbol = settings.app_currency_symbol || matched?.symbol || '₹';
  const decimals = Math.min(3, Math.max(0, Number(settings.app_amount_decimals ?? 2) || 2));
  const locale = settings.app_number_system === 'international' ? 'en-US' : 'en-IN';
  return { code, symbol, decimals, locale };
}

/**
 * Formats a monetary value recorded in base ledger currency.
 * If `foreignCurrencyCode` is specified and differs from base currency, converts using its exchange rate.
 */
export function formatMultiCurrencyValue(
  baseAmount: number,
  settings: SettingsMap,
  foreignCurrencyCode?: string | null,
  customRate?: number | null
): string {
  const num = Number(baseAmount || 0);
  const base = getBaseCurrencyMeta(settings);
  const multiEnabled = settings.currency_multi_enabled === '1';

  if (
    !multiEnabled ||
    !foreignCurrencyCode ||
    foreignCurrencyCode.toUpperCase() === base.code
  ) {
    return `${base.symbol}${num.toLocaleString(base.locale, {
      minimumFractionDigits: base.decimals,
      maximumFractionDigits: base.decimals,
    })}`;
  }

  const list = parseForeignCurrencies(settings.currency_rates_json);
  const target = list.find((c) => c.code.toUpperCase() === foreignCurrencyCode.toUpperCase());
  const rate = customRate && customRate > 0 ? customRate : Number(target?.rateToInr || 1);
  const symbol = target?.symbol || `${foreignCurrencyCode} `;
  const dec = target?.decimals ?? base.decimals;
  const converted = rate > 0 ? num / rate : num;
  const formattedFx = `${symbol}${converted.toLocaleString('en-US', {
    minimumFractionDigits: dec,
    maximumFractionDigits: dec,
  })}`;

  if (settings.currency_display_mode === 'foreign_primary') {
    return formattedFx;
  }

  const formattedBase = `${base.symbol}${num.toLocaleString(base.locale, {
    minimumFractionDigits: base.decimals,
    maximumFractionDigits: base.decimals,
  })}`;

  return `${formattedFx} (${formattedBase})`;
}

const CURRENCY_NOTE_REGEX = /\[Currency:[^\]]+\]\s*/g;

export function extractCurrencyCodeFromNote(notes?: string): string | null {
  const match = String(notes || '').match(/\[Currency:\s*([A-Z]{3})\b/);
  return match ? match[1].toUpperCase() : null;
}

export function stripCurrencyTag(notes?: string): string {
  return String(notes || '').replace(CURRENCY_NOTE_REGEX, '').trim();
}

export function buildCurrencyNoteTag(
  currencyCode: string,
  symbol: string,
  rateToBase: number,
  baseTotal: number,
  baseCode: string
): string {
  if (!currencyCode || currencyCode.toUpperCase() === baseCode.toUpperCase() || rateToBase <= 0) {
    return '';
  }
  const fxTotal = (baseTotal / rateToBase).toFixed(2);
  return `[Currency: ${currencyCode} ${symbol}${fxTotal} @ 1 ${currencyCode} = ${rateToBase.toFixed(2)} ${baseCode}]`;
}
