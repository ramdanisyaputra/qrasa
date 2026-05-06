<?php

namespace App\Support;

final class LanguageOptions
{
    public const ENGLISH = 'en';

    public const INDONESIAN = 'id';

    public const DEFAULT = self::ENGLISH;

    /**
     * @return array<int, array{code:string, name:string, label:string, locale:string}>
     */
    public static function all(): array
    {
        return [
            [
                'code' => self::ENGLISH,
                'name' => 'English',
                'label' => 'English',
                'locale' => 'en',
            ],
            [
                'code' => self::INDONESIAN,
                'name' => 'Bahasa Indonesia',
                'label' => 'Bahasa Indonesia',
                'locale' => 'id-ID',
            ],
        ];
    }

    /**
     * @return array<int, string>
     */
    public static function codes(): array
    {
        return array_column(self::all(), 'code');
    }

    public static function normalize(?string $value): string
    {
        $language = strtolower(trim((string) $value));

        return in_array($language, self::codes(), true)
            ? $language
            : self::DEFAULT;
    }

    public static function locale(?string $value): string
    {
        $language = self::normalize($value);

        foreach (self::all() as $option) {
            if ($option['code'] === $language) {
                return $option['locale'];
            }
        }

        return 'en';
    }
}
