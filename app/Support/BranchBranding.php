<?php

namespace App\Support;

use App\Models\Branch;
use Illuminate\Support\Str;

final class BranchBranding
{
    public const DEFAULT_PRIMARY_COLOR = '#b11226';

    public const DEFAULT_SECONDARY_COLOR = '#8f1020';

    public const DEFAULT_LOGO_URL = '/img/logo.svg';

    public const DEFAULT_RECEIPT_LOGO_URL = '/img/logo.png';

    /**
     * @return array{primary_color:string, secondary_color:string, logo_url:string, receipt_logo_url:string, guest_language:string}
     */
    public static function defaults(): array
    {
        return [
            'primary_color' => self::DEFAULT_PRIMARY_COLOR,
            'secondary_color' => self::DEFAULT_SECONDARY_COLOR,
            'logo_url' => self::DEFAULT_LOGO_URL,
            'receipt_logo_url' => self::DEFAULT_RECEIPT_LOGO_URL,
            'guest_language' => LanguageOptions::DEFAULT,
        ];
    }

    /**
     * @return array{primary_color:string, secondary_color:string, logo_url:string, receipt_logo_url:string, guest_language:string}
     */
    public static function forBranch(?Branch $branch): array
    {
        if ($branch === null) {
            return self::defaults();
        }

        return self::forArray([
            'primary_color' => $branch->primary_color,
            'secondary_color' => $branch->secondary_color,
            'logo_path' => $branch->logo_path,
            'receipt_logo_path' => $branch->receipt_logo_path,
            'guest_language' => $branch->guest_language,
        ]);
    }

    /**
     * @param  array<string, mixed>  $branch
     * @return array{primary_color:string, secondary_color:string, logo_url:string, receipt_logo_url:string, guest_language:string}
     */
    public static function forArray(array $branch): array
    {
        return [
            'primary_color' => self::normalizeColor(
                is_string($branch['primary_color'] ?? null) ? $branch['primary_color'] : null,
                self::DEFAULT_PRIMARY_COLOR,
            ),
            'secondary_color' => self::normalizeColor(
                is_string($branch['secondary_color'] ?? null) ? $branch['secondary_color'] : null,
                self::DEFAULT_SECONDARY_COLOR,
            ),
            'logo_url' => self::assetUrl(
                is_string($branch['logo_path'] ?? null) ? $branch['logo_path'] : null,
                self::DEFAULT_LOGO_URL,
            ),
            'receipt_logo_url' => self::assetUrl(
                is_string($branch['receipt_logo_path'] ?? null) ? $branch['receipt_logo_path'] : null,
                self::DEFAULT_RECEIPT_LOGO_URL,
            ),
            'guest_language' => LanguageOptions::normalize(
                is_string($branch['guest_language'] ?? null) ? $branch['guest_language'] : null,
            ),
        ];
    }

    public static function normalizeColor(?string $value, string $fallback): string
    {
        $color = trim((string) $value);

        return preg_match('/^#[0-9A-Fa-f]{6}$/', $color) === 1
            ? strtolower($color)
            : $fallback;
    }

    public static function assetUrl(?string $path, string $fallback): string
    {
        $path = trim((string) $path);

        if ($path === '') {
            return $fallback;
        }

        if (Str::startsWith($path, ['http://', 'https://', '/', 'data:'])) {
            return $path;
        }

        return '/storage/'.ltrim($path, '/');
    }
}
