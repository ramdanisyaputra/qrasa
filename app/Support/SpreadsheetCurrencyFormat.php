<?php

namespace App\Support;

class SpreadsheetCurrencyFormat
{
    public static function for(?string $currencyCode): string
    {
        $code = CurrencyOptions::normalize($currencyCode);
        $decimalPattern = CurrencyOptions::fractionDigits($code) === 0
            ? ''
            : '.00';

        return sprintf('"%s" #,##0%s', $code, $decimalPattern);
    }
}
