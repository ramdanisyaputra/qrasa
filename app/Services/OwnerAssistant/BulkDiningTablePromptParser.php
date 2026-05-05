<?php

namespace App\Services\OwnerAssistant;

use Illuminate\Support\Str;

class BulkDiningTablePromptParser
{
    /**
     * Parse common owner chat requests for bulk table creation before calling the LLM.
     *
     * @return array<string, mixed>|null
     */
    public function parse(string $prompt, ?int $branchId): ?array
    {
        if (! $this->looksLikeCreateTableRequest($prompt)) {
            return null;
        }

        preg_match_all(
            '/([a-z]+\d+)\s*(?:-|to|until|through|sampai|sampe|hingga|sd|s\/d)\s*([a-z]*\d+)\D{0,80}?(\d{1,2})\s*(?:orang|people|pax|seat|seats|kursi)\b/iu',
            $prompt,
            $matches,
            PREG_SET_ORDER,
        );

        if ($matches === []) {
            return null;
        }

        $groups = collect($matches)
            ->map(function (array $match): array {
                return [
                    'code_range' => Str::upper($match[1]).'-'.Str::upper($match[2]),
                    'seats' => (int) $match[3],
                ];
            })
            ->values()
            ->all();

        if ($groups === []) {
            return null;
        }

        return [
            'action' => 'create',
            'resource' => 'dining_table',
            'branch_id' => $branchId,
            'table_groups' => $groups,
        ];
    }

    private function looksLikeCreateTableRequest(string $prompt): bool
    {
        $normalizedPrompt = Str::of($prompt)->lower()->toString();

        return preg_match('/\b(add|create|generate|insert|make|tambah|buat|bikin)\b/u', $normalizedPrompt) === 1
            && preg_match('/\b(table|tables|meja)\b/u', $normalizedPrompt) === 1;
    }
}
