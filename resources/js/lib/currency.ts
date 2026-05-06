import { usePage } from '@inertiajs/react';

export type CurrencyContext = {
    code?: string | null;
    locale?: string | null;
    is_mixed_branch_currency?: boolean;
};

type CurrencyPageProps = {
    currency?: CurrencyContext | null;
};

export const DEFAULT_CURRENCY_CODE = 'IDR';
export const DEFAULT_CURRENCY_LOCALE = 'en';

const ZERO_DECIMAL_CURRENCY_CODES = new Set([
    'BIF',
    'CLP',
    'DJF',
    'GNF',
    'IDR',
    'ISK',
    'JPY',
    'KMF',
    'KRW',
    'PYG',
    'RWF',
    'UGX',
    'UYI',
    'VND',
    'VUV',
    'XAF',
    'XOF',
    'XPF',
]);

const normalizeCurrencyCode = (currencyCode?: string | null): string => {
    const normalizedCode = currencyCode?.trim().toUpperCase();

    return normalizedCode && /^[A-Z]{3}$/.test(normalizedCode)
        ? normalizedCode
        : DEFAULT_CURRENCY_CODE;
};

const normalizeLocale = (locale?: string | null): string =>
    locale?.trim() || DEFAULT_CURRENCY_LOCALE;

const defaultFractionOptions = (
    currencyCode: string,
    options: Intl.NumberFormatOptions,
): Intl.NumberFormatOptions =>
    options.notation === 'compact'
        ? {}
        : {
              minimumFractionDigits: ZERO_DECIMAL_CURRENCY_CODES.has(
                  currencyCode,
              )
                  ? 0
                  : 2,
              maximumFractionDigits: ZERO_DECIMAL_CURRENCY_CODES.has(
                  currencyCode,
              )
                  ? 0
                  : 2,
          };

export const getCurrencyFormatter = (
    currencyCode?: string | null,
    locale?: string | null,
    options: Intl.NumberFormatOptions = {},
): Intl.NumberFormat => {
    const normalizedCurrencyCode = normalizeCurrencyCode(currencyCode);

    return new Intl.NumberFormat(normalizeLocale(locale), {
        style: 'currency',
        currency: normalizedCurrencyCode,
        ...defaultFractionOptions(normalizedCurrencyCode, options),
        ...options,
    });
};

export const formatCurrency = (
    amount: number,
    currencyCode?: string | null,
    locale?: string | null,
    options: Intl.NumberFormatOptions = {},
): string => getCurrencyFormatter(currencyCode, locale, options).format(amount);

export function useCurrencyFormatter(
    currencyCode?: string | null,
    options: Intl.NumberFormatOptions = {},
): Intl.NumberFormat {
    const { currency } = usePage<CurrencyPageProps>().props;
    const resolvedCurrencyCode =
        currencyCode ?? currency?.code ?? DEFAULT_CURRENCY_CODE;
    const resolvedLocale = currency?.locale ?? DEFAULT_CURRENCY_LOCALE;

    return getCurrencyFormatter(
        resolvedCurrencyCode,
        resolvedLocale,
        options,
    );
}
