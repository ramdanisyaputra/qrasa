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
        $requestedBranchId = $this->requestedBranchId($request, $branches, $branchIds, $parameter);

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

        if ($this->wantsAllBranches($request, $parameter)) {
            return null;
        }

        $requestedSlug = $this->queryString($request, $parameter);

        if ($requestedSlug !== '') {
            /** @var Branch|null $requestedBranch */
            $requestedBranch = $this->branchForSlug($branches, $requestedSlug);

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
        foreach (array_unique([$parameter, 'branch', 'branch_id']) as $key) {
            $value = $request->query($key);

            if (is_string($value) && strcasecmp(trim($value), self::ALL_BRANCHES_SENTINEL) === 0) {
                return true;
            }
        }

        return false;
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

    /**
     * Resolve an accessible branch from either the preferred slug query parameter or the legacy id parameter.
     *
     * @param  Collection<int, Branch>  $branches
     * @param  array<int, int>  $branchIds
     */
    private function requestedBranchId(
        Request $request,
        Collection $branches,
        array $branchIds,
        string $legacyParameter,
    ): ?int {
        $requestedSlug = $this->queryString($request, 'branch');

        if ($requestedSlug !== '' && strcasecmp($requestedSlug, self::ALL_BRANCHES_SENTINEL) !== 0) {
            $branch = $this->branchForSlug($branches, $requestedSlug);

            if ($branch !== null) {
                return (int) $branch->id;
            }
        }

        foreach (array_unique([$legacyParameter, 'branch_id']) as $parameter) {
            $requestedBranchId = $this->normalizeBranchId($request->query($parameter));

            if ($requestedBranchId !== null && in_array($requestedBranchId, $branchIds, true)) {
                return $requestedBranchId;
            }
        }

        return null;
    }

    /**
     * Resolve a slug only when it points to exactly one accessible branch.
     *
     * Branch slugs are unique per owner, so branch-member users can theoretically have
     * two accessible branches with the same slug from different owners. In that case we
     * avoid guessing and let the normal remembered/default branch fallback apply.
     *
     * @param  Collection<int, Branch>  $branches
     */
    private function branchForSlug(Collection $branches, string $slug): ?Branch
    {
        $matches = $branches
            ->filter(fn (Branch $branch): bool => (string) $branch->slug === $slug)
            ->values();

        if ($matches->count() === 1) {
            /** @var Branch $branch */
            $branch = $matches->first();

            return $branch;
        }

        $branchIds = $this->extractBranchIds($branches);

        if ($branchIds === []) {
            return null;
        }

        $matchingIds = Branch::query()
            ->whereIn('id', $branchIds)
            ->where('slug', $slug)
            ->pluck('id')
            ->map(fn ($id): int => (int) $id)
            ->values();

        if ($matchingIds->count() !== 1) {
            return null;
        }

        /** @var Branch|null $branch */
        $branch = $branches->firstWhere('id', $matchingIds->first());

        return $branch;
    }

    private function sessionKey(Request $request): string
    {
        $userId = (int) ($request->user()?->getAuthIdentifier() ?? 0);

        return $userId > 0
            ? sprintf('preferred_branch_id.%d', $userId)
            : 'preferred_branch_id';
    }

    private function queryString(Request $request, string $key): string
    {
        $value = $request->query($key);

        return is_scalar($value) ? trim((string) $value) : '';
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
