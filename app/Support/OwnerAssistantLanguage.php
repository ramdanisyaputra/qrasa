<?php

namespace App\Support;

use Illuminate\Support\Str;

final class OwnerAssistantLanguage
{
    public const AUTO = 'auto';

    public const ENGLISH = 'en';

    public const INDONESIAN = 'id';

    /**
     * @return array<int, string>
     */
    public static function allowed(): array
    {
        return [
            self::AUTO,
            self::ENGLISH,
            self::INDONESIAN,
        ];
    }

    public static function normalize(mixed $value): string
    {
        $language = Str::of((string) $value)->lower()->trim()->toString();

        return in_array($language, self::allowed(), true)
            ? $language
            : self::AUTO;
    }

    public static function promptInstruction(string $language): string
    {
        return match (self::normalize($language)) {
            self::ENGLISH => 'Answer in English, even when the owner writes in another language. Translate tool messages and operational labels into natural English while preserving real saved names exactly.',
            self::INDONESIAN => 'Jawab dalam Bahasa Indonesia yang natural untuk pemilik restoran. Terjemahkan pesan tool dan label operasional ke Bahasa Indonesia, tetapi pertahankan nama cabang, menu, supplier, dan data tersimpan lainnya persis seperti aslinya.',
            default => 'Auto mode: detect the dominant language of the owner\'s latest question and answer in that same language. If the owner explicitly asks to switch language, follow that requested language. If the message mixes languages, use the language that makes the answer easiest for the owner. Do not say a local-language question is unclear "in English"; clarify in the owner\'s language.',
        };
    }

    public static function useIndonesianForDirectReply(string $language, string $prompt): bool
    {
        $language = self::normalize($language);

        if ($language === self::INDONESIAN) {
            return true;
        }

        if ($language === self::ENGLISH) {
            return false;
        }

        return self::looksIndonesian($prompt);
    }

    private static function looksIndonesian(string $prompt): bool
    {
        $normalized = Str::of($prompt)->lower()->squish()->toString();

        if (preg_match('/\b(bahasa\s+inggris|english|in\s+english|use\s+english)\b/u', $normalized) === 1) {
            return false;
        }

        if (preg_match('/\b(bahasa\s+indonesia|bahasa\s+indo|indonesian|pakai\s+bahasa|pake\s+bahasa|gunakan\s+bahasa|jawab\s+.*indonesia)\b/u', $normalized) === 1) {
            return true;
        }

        preg_match_all(
            '/\b(gmn|gimana|bagaimana|cara|menggunakan|pakai|pake|tolong|kasih|buat|buatin|bikin|bikinin|tambah|hapus|ubah|coba|dong|sekarang|gak|ga|nggak|meja|cabang|laporan|hari\s+ini|minggu|bulan|stok|bahan|pemasok|berapa|apa|yang|untuk|dengan|sampai|sampe|orang|kursi)\b/u',
            $normalized,
            $matches,
        );

        return count(array_unique($matches[0] ?? [])) >= 2;
    }
}
