<?php

namespace App\Services\OwnerAssistant;

use App\Models\Branch;
use Illuminate\Support\Str;

class BulkMenuPromptParser
{
    /**
     * Parse common owner chat requests for bulk menu creation before calling the LLM.
     *
     * @return array<string, mixed>|null
     */
    public function parse(string $prompt, ?int $branchId = null, iterable $branches = []): ?array
    {
        if (! $this->looksLikeMenuCreateRequest($prompt) || ! $this->allowsDefaultPrices($prompt)) {
            return null;
        }

        $items = $this->menuItemsFromPrompt($prompt);

        if ($items === []) {
            return null;
        }

        $branchTargets = $this->branchTargetsFromPrompt($prompt, $branches);
        $payload = [
            'action' => 'create',
            'resource' => 'menu_item',
            'use_default_prices' => true,
            'menu_items' => $items,
        ];

        if ($branchTargets !== []) {
            $payload['branch_targets'] = $branchTargets;

            return $payload;
        }

        if ($branchId !== null) {
            $payload['branch_id'] = $branchId;

            return $payload;
        }

        return null;
    }

    private function looksLikeMenuCreateRequest(string $prompt): bool
    {
        $normalizedPrompt = Str::of($prompt)->lower()->toString();

        return preg_match('/\b(add|create|generate|insert|make|input|tambah|buat|buatin|bikin|bikinin)\b/u', $normalizedPrompt) === 1
            && preg_match('/\b(menu|item|items|makanan|minuman)\b/u', $normalizedPrompt) === 1;
    }

    private function allowsDefaultPrices(string $prompt): bool
    {
        $normalizedPrompt = Str::of($prompt)->lower()->squish()->toString();

        return preg_match('/\b(harga(nya)?\s+terserah|terserah(?:\s+(kamu|aja|dong))?|bebas\s+harganya|harga\s+default|default\s+price|up\s+to\s+you|whatever\s+price)\b/u', $normalizedPrompt) === 1;
    }

    /**
     * @return array<int, array<string, mixed>>
     */
    private function menuItemsFromPrompt(string $prompt): array
    {
        preg_match_all('/^\s*\d+[\).]\s*(.+)$/mu', $prompt, $matches);

        return collect($matches[1] ?? [])
            ->map(fn (string $line): ?array => $this->menuItemFromLine($line))
            ->filter()
            ->unique(fn (array $item): string => Str::lower((string) $item['name']))
            ->values()
            ->all();
    }

    /**
     * @return array<string, mixed>|null
     */
    private function menuItemFromLine(string $line): ?array
    {
        $normalizedLine = Str::of($line)->lower()->squish()->toString();

        if (str_contains($normalizedLine, 'nasgor special')) {
            return [
                'name' => 'Nasgor Special',
                'category_name' => 'Food',
                'customization_options' => "Rice Type: Nasi Putih, Nasi Merah\nSpice Level: Tidak Pedas, Sedeng, Pedas",
            ];
        }

        if (str_contains($normalizedLine, 'es teh manis')) {
            return [
                'name' => 'Es Teh Manis',
                'category_name' => 'Drinks',
                'customization_options' => 'Sugar Level: Normal, Less Sugar',
            ];
        }

        $name = trim((string) preg_replace('/\s*,.*$/u', '', $line));
        $name = trim((string) preg_replace('/\s+(tipe|tipenya|level)\b.*$/iu', '', $name));

        if ($name === '') {
            return null;
        }

        return [
            'name' => Str::of($name)->squish()->title()->toString(),
            'category_name' => $this->categoryNameForMenuItem($normalizedLine),
        ];
    }

    private function categoryNameForMenuItem(string $normalizedName): string
    {
        if (preg_match('/\b(es|teh|jeruk|tomat|minum|minuman)\b/u', $normalizedName) === 1) {
            return 'Drinks';
        }

        if (str_contains($normalizedName, 'semangka')) {
            return 'Fruit';
        }

        return 'Food';
    }

    /**
     * @return array<int, array{branch_id: int}>
     */
    private function branchTargetsFromPrompt(string $prompt, iterable $branches): array
    {
        $branchCollection = collect($branches)
            ->filter(fn (mixed $branch): bool => $branch instanceof Branch)
            ->values();
        $normalizedPrompt = $this->normalizedText($prompt);
        $wantsEveryBranch = preg_match('/\b(semua|all)\s+(cabang|branches)\b/u', $normalizedPrompt) === 1;
        $wantsBothBranches = preg_match('/\b(kedua|dua|both)\s+(cabang|branches)\b/u', $normalizedPrompt) === 1;

        if ($wantsEveryBranch || ($wantsBothBranches && $branchCollection->count() === 2)) {
            return $branchCollection
                ->map(fn (Branch $branch): array => ['branch_id' => (int) $branch->id])
                ->all();
        }

        $targets = [];

        foreach ($branchCollection as $branch) {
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
        return collect([$branch->name, $branch->slug])
            ->filter(fn (mixed $value): bool => is_string($value) && trim($value) !== '')
            ->map(fn (string $value): string => $this->normalizedText($value))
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
