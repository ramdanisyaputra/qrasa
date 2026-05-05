<?php

namespace App\Support;

use App\Models\Branch;

class BranchUrlScope
{
    /**
     * Build branch scope query parameters for URLs.
     *
     * Human-facing navigation should use the branch slug. Numeric ids stay as a
     * fallback for legacy data only; authorization must still happen server-side.
     *
     * @param  array<string, mixed>  $parameters
     * @return array<string, mixed>
     */
    public static function query(Branch|int|null $branch, array $parameters = []): array
    {
        if ($branch === null) {
            return $parameters;
        }

        $branchId = $branch instanceof Branch ? (int) $branch->id : (int) $branch;
        $slug = $branch instanceof Branch
            ? $branch->slug
            : Branch::query()->whereKey($branchId)->value('slug');

        $scope = is_string($slug) && trim($slug) !== ''
            ? ['branch' => trim($slug)]
            : ['branch_id' => $branchId];

        return [
            ...$scope,
            ...$parameters,
        ];
    }
}
