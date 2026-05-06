<?php

namespace App\Services\OwnerAssistant;

use App\Models\Branch;
use Illuminate\Support\Str;

class BulkDiningTablePromptParser
{
    /**
     * Parse common owner chat requests for bulk table creation before calling the LLM.
     *
     * @return array<string, mixed>|null
     */
    public function parse(string $prompt, ?int $branchId, iterable $branches = []): ?array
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

        $branchTargets = $this->branchTargetsFromPrompt($prompt, $branches);

        if ($branchTargets !== []) {
            return [
                'action' => 'create',
                'resource' => 'dining_table',
                'table_groups' => $groups,
                'branch_targets' => $branchTargets,
            ];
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

        return preg_match('/\b(add|create|generate|insert|make|tambah|buat|buatin|bikin|bikinin)\b/u', $normalizedPrompt) === 1
            && preg_match('/\b(table|tables|meja)\b/u', $normalizedPrompt) === 1;
    }

    /**
     * @return array<int, array{branch_id: int}>
     */
    private function branchTargetsFromPrompt(string $prompt, iterable $branches): array
    {
        $normalizedPrompt = $this->normalizedText($prompt);
        $targets = [];

        foreach ($branches as $branch) {
            if (! $branch instanceof Branch) {
                continue;
            }

            foreach ($this->branchSearchCandidates($branch) as $candidate) {
                if ($candidate !== '' && $this->containsNormalizedPhrase($normalizedPrompt, $candidate)) {
                    $targets[(int) $branch->id] = ['branch_id' => (int) $branch->id];

                    break;
                }
            }
        }

        return array_values($targets);
    }

    /**
     * @return array<int, string>
     */
    private function branchSearchCandidates(Branch $branch): array
    {
        $candidates = collect([
            $branch->name,
            $branch->slug,
        ])
            ->filter(fn (mixed $value): bool => is_string($value) && trim($value) !== '')
            ->map(fn (string $value): string => $this->normalizedText($value))
            ->filter()
            ->values();

        return $candidates
            ->flatMap(function (string $candidate): array {
                $withoutLeadingLabel = preg_replace('/^(cabang|branch)\s+/u', '', $candidate) ?? $candidate;

                return mb_strlen($withoutLeadingLabel) >= 3
                    ? [$candidate, $withoutLeadingLabel]
                    : [$candidate];
            })
            ->unique()
            ->values()
            ->all();
    }

    private function normalizedText(string $value): string
    {
        return Str::of($value)
            ->lower()
            ->replaceMatches('/[^\pL\pN]+/u', ' ')
            ->squish()
            ->toString();
    }

    private function containsNormalizedPhrase(string $haystack, string $needle): bool
    {
        return preg_match('/(?:^|\s)'.preg_quote($needle, '/').'(?:\s|$)/u', $haystack) === 1;
    }
}
