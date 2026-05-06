<?php

namespace App\Support;

use NumberFormatter;

class CurrencyFormatter
{
    public static function format(float|int|string|null $amount, ?string $currencyCode = null, string $locale = 'en'): string
    {
        $code = CurrencyOptions::normalize($currencyCode);
        $value = (float) ($amount ?? 0);

        if (class_exists(NumberFormatter::class)) {
            $formatter = new NumberFormatter($locale, NumberFormatter::CURRENCY);
            $fractionDigits = CurrencyOptions::fractionDigits($code);
            $formatter->setAttribute(NumberFormatter::MIN_FRACTION_DIGITS, $fractionDigits);
            $formatter->setAttribute(NumberFormatter::MAX_FRACTION_DIGITS, $fractionDigits);
            $formatted = $formatter->formatCurrency($value, $code);

            if (is_string($formatted) && $formatted !== '') {
                return $formatted;
            }
        }

        $fractionDigits = CurrencyOptions::fractionDigits($code);

        return $code.' '.number_format($value, $fractionDigits, '.', ',');
    }
}
