<?php

namespace App\Http\Middleware;

use App\Enums\OrderStatus;
use App\Models\Order;
use App\Support\CurrencyOptions;
use App\Support\PreferredBranchResolver;
use Illuminate\Http\Request;
use Illuminate\Support\Collection;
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
            ->get(['id', 'name', 'slug', 'currency_code'])
            ->map(fn ($branch) => [
                'id' => (int) $branch->id,
                'name' => $branch->name,
                'slug' => $branch->slug,
                'currency_code' => CurrencyOptions::normalize($branch->currency_code),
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
            'currency' => fn () => $this->resolveCurrencyContext($request, $userBranches),
        ];
    }

    /**
     * Resolve the display currency for the current branch-scoped page.
     *
     * @param  Collection<int, array{id:int, name:string, slug:string|null, currency_code:string}>  $userBranches
     * @return array{code:string, locale:string, is_mixed_branch_currency:bool}
     */
    private function resolveCurrencyContext(Request $request, Collection $userBranches): array
    {
        if ($userBranches->isEmpty()) {
            return [
                'code' => CurrencyOptions::DEFAULT_CODE,
                'locale' => 'en',
                'is_mixed_branch_currency' => false,
            ];
        }

        $preferredBranchResolver = app(PreferredBranchResolver::class);
        $wantsAllBranches = $preferredBranchResolver->wantsAllBranches($request);
        $queryBranchSlug = trim((string) $request->query('branch', ''));
        $queryBranchId = $this->normalizeBranchId($request->query('branch_id'));

        $selectedBranch = null;

        if (! $wantsAllBranches && $queryBranchSlug !== '') {
            $selectedBranch = $userBranches->firstWhere('slug', $queryBranchSlug);
        }

        if (! $wantsAllBranches && $selectedBranch === null && $queryBranchId !== null) {
            $selectedBranch = $userBranches->firstWhere('id', $queryBranchId);
        }

        if ($selectedBranch === null && ($rememberedBranchId = $preferredBranchResolver->rememberedBranchId($request)) !== null) {
            $selectedBranch = $userBranches->firstWhere('id', $rememberedBranchId);
        }

        $selectedBranch ??= $userBranches->first();

        $uniqueCurrencyCodes = $userBranches
            ->pluck('currency_code')
            ->map(fn ($currencyCode): string => CurrencyOptions::normalize(is_string($currencyCode) ? $currencyCode : null))
            ->unique()
            ->values();

        return [
            'code' => CurrencyOptions::normalize(data_get($selectedBranch, 'currency_code')),
            'locale' => 'en',
            'is_mixed_branch_currency' => $wantsAllBranches && $uniqueCurrencyCodes->count() > 1,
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

    private function normalizeBranchId(mixed $value): ?int
    {
        if (is_int($value)) {
            return $value > 0 ? $value : null;
        }

        if (! is_string($value)) {
            return null;
        }

        $value = trim($value);

        if ($value === '' || ! ctype_digit($value)) {
            return null;
        }

        $branchId = (int) $value;

        return $branchId > 0 ? $branchId : null;
    }
}
