<?php

namespace App\Support;

use ResourceBundle;

class CurrencyOptions
{
    public const DEFAULT_CODE = 'IDR';

    private const ZERO_DECIMAL_CODES = [
        'BIF', 'CLP', 'DJF', 'GNF', 'IDR', 'ISK', 'JPY', 'KMF', 'KRW',
        'PYG', 'RWF', 'UGX', 'UYI', 'VND', 'VUV', 'XAF', 'XOF', 'XPF',
    ];

    private const ACTIVE_CODES = [
        'AED', 'AFN', 'ALL', 'AMD', 'ANG', 'AOA', 'ARS', 'AUD', 'AWG', 'AZN',
        'BAM', 'BBD', 'BDT', 'BGN', 'BHD', 'BIF', 'BMD', 'BND', 'BOB', 'BOV',
        'BRL', 'BSD', 'BTN', 'BWP', 'BYN', 'BZD', 'CAD', 'CDF', 'CHE', 'CHF',
        'CHW', 'CLF', 'CLP', 'CNY', 'COP', 'COU', 'CRC', 'CUC', 'CUP', 'CVE',
        'CZK', 'DJF', 'DKK', 'DOP', 'DZD', 'EGP', 'ERN', 'ETB', 'EUR', 'FJD',
        'FKP', 'GBP', 'GEL', 'GHS', 'GIP', 'GMD', 'GNF', 'GTQ', 'GYD', 'HKD',
        'HNL', 'HTG', 'HUF', 'IDR', 'ILS', 'INR', 'IQD', 'IRR', 'ISK', 'JMD',
        'JOD', 'JPY', 'KES', 'KGS', 'KHR', 'KMF', 'KPW', 'KRW', 'KWD', 'KYD',
        'KZT', 'LAK', 'LBP', 'LKR', 'LRD', 'LSL', 'LYD', 'MAD', 'MDL', 'MGA',
        'MKD', 'MMK', 'MNT', 'MOP', 'MRU', 'MUR', 'MVR', 'MWK', 'MXN', 'MXV',
        'MYR', 'MZN', 'NAD', 'NGN', 'NIO', 'NOK', 'NPR', 'NZD', 'OMR', 'PAB',
        'PEN', 'PGK', 'PHP', 'PKR', 'PLN', 'PYG', 'QAR', 'RON', 'RSD', 'RUB',
        'RWF', 'SAR', 'SBD', 'SCR', 'SDG', 'SEK', 'SGD', 'SHP', 'SLE', 'SLL',
        'SOS', 'SRD', 'SSP', 'STN', 'SVC', 'SYP', 'SZL', 'THB', 'TJS', 'TMT',
        'TND', 'TOP', 'TRY', 'TTD', 'TWD', 'TZS', 'UAH', 'UGX', 'USD', 'USN',
        'UYI', 'UYU', 'UYW', 'UZS', 'VED', 'VES', 'VND', 'VUV', 'WST', 'XAF',
        'XAG', 'XAU', 'XBA', 'XBB', 'XBC', 'XBD', 'XCD', 'XCG', 'XDR', 'XOF',
        'XPD', 'XPF', 'XPT', 'XSU', 'XUA', 'YER', 'ZAR', 'ZMW', 'ZWG',
    ];

    /**
     * @return array<int, array{code:string, name:string, label:string}>
     */
    public static function all(): array
    {
        return collect(self::ACTIVE_CODES)
            ->map(fn (string $code): array => [
                'code' => $code,
                'name' => self::displayName($code),
                'label' => $code.' - '.self::displayName($code),
            ])
            ->values()
            ->all();
    }

    /**
     * @return array<int, string>
     */
    public static function codes(): array
    {
        return self::ACTIVE_CODES;
    }

    public static function normalize(?string $code): string
    {
        $normalizedCode = strtoupper(trim((string) $code));

        return in_array($normalizedCode, self::ACTIVE_CODES, true)
            ? $normalizedCode
            : self::DEFAULT_CODE;
    }

    public static function fractionDigits(?string $code): int
    {
        return in_array(self::normalize($code), self::ZERO_DECIMAL_CODES, true)
            ? 0
            : 2;
    }

    private static function displayName(string $code): string
    {
        static $currencies = null;

        if ($currencies === null && class_exists(ResourceBundle::class)) {
            $bundle = ResourceBundle::create('en', 'ICUDATA-curr');
            $currencies = $bundle instanceof ResourceBundle
                ? $bundle->get('Currencies')
                : false;
        }

        if ($currencies instanceof ResourceBundle) {
            $currency = $currencies->get($code);

            if ($currency instanceof ResourceBundle) {
                $name = $currency->get(1);

                if (is_string($name) && trim($name) !== '') {
                    return $name;
                }
            }
        }

        return $code;
    }
}
