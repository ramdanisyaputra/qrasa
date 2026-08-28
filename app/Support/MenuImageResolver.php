<?php

namespace App\Support;

use Illuminate\Support\Str;

final class MenuImageResolver
{
    /**
     * Resolve a stored menu image path or URL into a browser-accessible URL.
     */
    public static function resolve(?string $image): ?string
    {
        if ($image === null) {
            return null;
        }

        $trimmed = trim($image);

        if ($trimmed === '') {
            return null;
        }

        if (Str::startsWith($trimmed, ['http://', 'https://', 'data:'])) {
            return $trimmed;
        }

        $normalizedPath = preg_replace('#^/*(?:storage/+)+#i', '', $trimmed);
        $normalizedPath = ltrim((string) $normalizedPath, '/');

        if ($normalizedPath === '') {
            return null;
        }

        return '/storage/'.$normalizedPath;
    }

    /**
     * Resolve a stored menu image path into a relative path on the public storage disk.
     */
    public static function diskPath(?string $image): ?string
    {
        if ($image === null) {
            return null;
        }

        $trimmed = trim($image);

        if ($trimmed === '' || Str::startsWith($trimmed, ['http://', 'https://', 'data:'])) {
            return null;
        }

        $normalizedPath = preg_replace('#^/*(?:storage/+)+#i', '', $trimmed);
        $normalizedPath = ltrim((string) $normalizedPath, '/');

        return $normalizedPath !== '' ? $normalizedPath : null;
    }
}
