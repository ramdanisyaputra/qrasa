<?php

namespace App\Http\Middleware;

use App\Enums\OrderStatus;
use App\Models\Order;
use App\Support\PreferredBranchResolver;
use Illuminate\Http\Request;
use Inertia\Middleware;

class HandleInertiaRequests extends Middleware
{
    /**
     * The root template that's loaded on the first page visit.
     *
     * @see https://inertiajs.com/server-side-setup#root-template
     *
     * @var string
     */
    protected $rootView = 'app';

    /**
     * Determines the current asset version.
     *
     * @see https://inertiajs.com/asset-versioning
     */
    public function version(Request $request): ?string
    {
        return parent::version($request);
    }

    /**
     * Define the props that are shared by default.
     *
     * @see https://inertiajs.com/shared-data
     *
     * @return array<string, mixed>
     */
    public function share(Request $request): array
    {
        $user = $request->user();
        $userBranches = $user?->accessibleBranchesQuery()
            ->orderBy('name')
            ->get(['id', 'name', 'slug'])
            ->map(fn ($branch) => [
                'id' => (int) $branch->id,
                'name' => $branch->name,
                'slug' => $branch->slug,
            ]) ?? collect();
        $newQrOrdersCount = $this->resolveNewQrOrdersCount($request);
        $accessibleBranchIds = $user?->allAccessibleBranches()
            ->pluck('id')
            ->map(fn ($branchId): int => (int) $branchId)
            ->values()
            ->all() ?? [];

        return [
            ...parent::share($request),
            'name' => config('app.name'),
            'auth' => [
                'user' => $user,
                'permissions' => [
                    'canManageBranches' => $user?->canManageAnyBranch() ?? false,
                    'canViewReports' => $user?->hasAnyBranchPermissionIn($accessibleBranchIds, 'view-reports') ?? false,
                    'canManageTaxSettings' => $user?->hasAnyBranchPermissionIn($accessibleBranchIds, 'manage-tax-settings') ?? false,
                    'canManageSupplyChain' => $user?->hasAnyBranchPermissionIn($accessibleBranchIds, 'manage-supply-chain') ?? false,
                    'canManagePromos' => $user?->hasAnyBranchPermissionIn($accessibleBranchIds, 'manage-orders') ?? false,
                ],
                'notifications' => [
                    'newQrOrdersCount' => $newQrOrdersCount,
                ],
            ],
            'sidebarOpen' => ! $request->hasCookie('sidebar_state') || $request->cookie('sidebar_state') === 'true',
            'preferredBranchId' => fn () => app(PreferredBranchResolver::class)->rememberedBranchId($request),
            'userBranches' => fn () => $userBranches,
        ];
    }

    /**
     * Resolve count of incoming orders for branches manageable by the current user.
     */
    private function resolveNewQrOrdersCount(Request $request): int
    {
        $user = $request->user();

        if ($user === null) {
            return 0;
        }

        $manageableBranchIds = $user
            ->allAccessibleBranches()
            ->filter(fn ($branch) => $user->hasBranchPermission((int) $branch->id, 'manage-orders'))
            ->pluck('id')
            ->map(fn ($branchId): int => (int) $branchId)
            ->values()
            ->all();

        if ($manageableBranchIds === []) {
            return 0;
        }

        return Order::query()
            ->whereIn('branch_id', $manageableBranchIds)
            ->whereIn('channel', ['qr', 'cashier'])
            ->whereIn('status', [
                OrderStatus::New->value,
                OrderStatus::Confirmed->value,
            ])
            ->count();
    }
}
