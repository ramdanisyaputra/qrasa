<?php

namespace App\Support;

use App\Models\Branch;
use Illuminate\Http\Request;
use Illuminate\Support\Collection;

class PreferredBranchResolver
{
    private const ALL_BRANCHES_SENTINEL = 'all';

    /**
     * Resolve the active branch from request, remembered session value, or the first accessible branch.
     *
     * @param  Collection<int, Branch>  $branches
     */
    public function resolve(
        Request $request,
        Collection $branches,
        bool $allowAll = false,
        string $parameter = 'branch_id',
    ): ?int {
        if ($branches->isEmpty()) {
            return null;
        }

        if ($allowAll && $this->wantsAllBranches($request, $parameter)) {
            return null;
        }

        $branchIds = $this->extractBranchIds($branches);
        $requestedBranchId = $this->normalizeBranchId($request->query($parameter));

        if ($requestedBranchId !== null && in_array($requestedBranchId, $branchIds, true)) {
            $this->remember($request, $requestedBranchId);

            return $requestedBranchId;
        }

        $rememberedBranchId = $this->rememberedBranchId($request);

        if ($rememberedBranchId !== null && in_array($rememberedBranchId, $branchIds, true)) {
            return $rememberedBranchId;
        }

        $fallbackBranchId = $branchIds[0] ?? null;

        if ($fallbackBranchId !== null) {
            $this->remember($request, $fallbackBranchId);
        }

        return $fallbackBranchId;
    }

    /**
     * Resolve the active branch from a slug parameter while reusing the remembered branch preference.
     *
     * @param  Collection<int, Branch>  $branches
     */
    public function resolveBySlug(
        Request $request,
        Collection $branches,
        string $parameter = 'branch',
    ): ?Branch {
        if ($branches->isEmpty()) {
            return null;
        }

        $requestedSlug = trim((string) $request->query($parameter, ''));

        if ($requestedSlug !== '') {
            /** @var Branch|null $requestedBranch */
            $requestedBranch = $branches->first(
                fn (Branch $branch): bool => $branch->slug === $requestedSlug,
            );

            if ($requestedBranch !== null) {
                $this->remember($request, (int) $requestedBranch->id);

                return $requestedBranch;
            }
        }

        $rememberedBranchId = $this->rememberedBranchId($request);

        if ($rememberedBranchId !== null) {
            /** @var Branch|null $rememberedBranch */
            $rememberedBranch = $branches->first(
                fn (Branch $branch): bool => (int) $branch->id === $rememberedBranchId,
            );

            if ($rememberedBranch !== null) {
                return $rememberedBranch;
            }
        }

        /** @var Branch|null $fallbackBranch */
        $fallbackBranch = $branches->first();

        if ($fallbackBranch !== null) {
            $this->remember($request, (int) $fallbackBranch->id);
        }

        return $fallbackBranch;
    }

    public function wantsAllBranches(Request $request, string $parameter = 'branch_id'): bool
    {
        $value = $request->query($parameter);

        return is_string($value) && strcasecmp(trim($value), self::ALL_BRANCHES_SENTINEL) === 0;
    }

    public function remember(Request $request, int $branchId): void
    {
        $request->session()->put($this->sessionKey($request), $branchId);
    }

    public function rememberedBranchId(Request $request): ?int
    {
        return $this->normalizeBranchId(
            $request->session()->get($this->sessionKey($request)),
        );
    }

    /**
     * @param  Collection<int, Branch>  $branches
     * @return array<int, int>
     */
    private function extractBranchIds(Collection $branches): array
    {
        return $branches
            ->pluck('id')
            ->map(fn ($branchId): int => (int) $branchId)
            ->filter(fn (int $branchId): bool => $branchId > 0)
            ->values()
            ->all();
    }

    private function sessionKey(Request $request): string
    {
        $userId = (int) ($request->user()?->getAuthIdentifier() ?? 0);

        return $userId > 0
            ? sprintf('preferred_branch_id.%d', $userId)
            : 'preferred_branch_id';
    }

    private function normalizeBranchId(mixed $value): ?int
    {
        if (is_int($value)) {
            return $value > 0 ? $value : null;
        }

        if (is_string($value)) {
            $value = trim($value);

            if ($value === '' || ! ctype_digit($value)) {
                return null;
            }

            $value = (int) $value;

            return $value > 0 ? $value : null;
        }

        if (is_numeric($value)) {
            $value = (int) $value;

            return $value > 0 ? $value : null;
        }

        return null;
    }
}
