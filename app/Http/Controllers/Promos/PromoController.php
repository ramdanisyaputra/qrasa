<?php

namespace App\Http\Controllers\Promos;

use App\Enums\OrderSource;
use App\Enums\PromoCampaignType;
use App\Http\Controllers\Controller;
use App\Http\Requests\Promos\SavePromoRequest;
use App\Models\Branch;
use App\Models\MenuItem;
use App\Models\PromoVoucher;
use App\Support\BranchUrlScope;
use App\Support\PreferredBranchResolver;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Collection;
use Inertia\Inertia;
use Inertia\Response;

class PromoController extends Controller
{
    /**
     * Display promo management page.
     */
    public function index(Request $request, PreferredBranchResolver $preferredBranchResolver): Response
    {
        $manageableBranches = $this->manageableBranches($request);

        abort_if($manageableBranches->isEmpty(), 403);

        $selectedBranchId = $preferredBranchResolver->resolve($request, $manageableBranches);
        /** @var Branch $selectedBranch */
        $selectedBranch = $manageableBranches->firstWhere('id', $selectedBranchId);

        $menuItems = MenuItem::query()
            ->where('branch_id', $selectedBranchId)
            ->orderBy('name')
            ->get(['id', 'name', 'price'])
            ->map(fn (MenuItem $menuItem): array => [
                'id' => (int) $menuItem->id,
                'name' => $menuItem->name,
                'price' => (float) $menuItem->price,
            ])
            ->values();

        $menuItemsById = $menuItems->keyBy('id');

        $promos = PromoVoucher::query()
            ->where('user_id', $selectedBranch->user_id)
            ->where(function ($query) use ($selectedBranchId): void {
                $query->whereNull('branch_id')
                    ->orWhere('branch_id', $selectedBranchId);
            })
            ->orderBy('priority')
            ->orderByDesc('valid_from')
            ->get()
            ->map(fn (PromoVoucher $promo): array => $this->mapPromoForPage($promo, $menuItemsById))
            ->values();

        return Inertia::render('promos/index', [
            'branches' => $manageableBranches
                ->map(fn (Branch $branch): array => [
                    'id' => (int) $branch->id,
                    'name' => $branch->name,
                    'slug' => $branch->slug,
                ])
                ->values(),
            'selectedBranchId' => (int) $selectedBranchId,
            'menuItems' => $menuItems,
            'promos' => $promos,
            'campaignTypeOptions' => collect(PromoCampaignType::cases())
                ->map(fn (PromoCampaignType $type): array => [
                    'value' => $type->value,
                    'label' => $type->label(),
                ])
                ->values(),
            'sourceOptions' => collect(OrderSource::cases())
                ->map(fn (OrderSource $source): array => [
                    'value' => $source->value,
                    'label' => $source->label(),
                ])
                ->values(),
        ]);
    }

    /**
     * Store new promo.
     */
    public function store(SavePromoRequest $request): RedirectResponse
    {
        $branch = Branch::query()->findOrFail((int) $request->validated('branch_id'));

        abort_unless($request->user()?->hasBranchPermission((int) $branch->id, 'manage-orders'), 403);

        PromoVoucher::query()->create(
            $this->promoAttributes($request, $branch),
        );

        return to_route('promos.index', BranchUrlScope::query($branch))
            ->with('toast', ['type' => 'success', 'message' => __('Promo created.')]);
    }

    /**
     * Update promo.
     */
    public function update(SavePromoRequest $request, PromoVoucher $promo): RedirectResponse
    {
        $branch = Branch::query()->findOrFail((int) $request->validated('branch_id'));

        abort_unless($this->canManagePromo($request, $promo, $branch), 403);

        $promo->update(
            $this->promoAttributes($request, $branch, $promo),
        );

        return to_route('promos.index', BranchUrlScope::query($branch))
            ->with('toast', ['type' => 'success', 'message' => __('Promo updated.')]);
    }

    /**
     * Delete promo.
     */
    public function destroy(Request $request, PromoVoucher $promo): RedirectResponse
    {
        abort_unless($this->canDeletePromo($request, $promo), 403);

        $branchId = $promo->branch_id;

        $promo->delete();

        return to_route('promos.index', BranchUrlScope::query($branchId))
            ->with('toast', ['type' => 'success', 'message' => __('Promo deleted.')]);
    }

    /**
     * @return Collection<int, Branch>
     */
    private function manageableBranches(Request $request): Collection
    {
        $user = $request->user();

        if ($user === null) {
            return collect();
        }

        return $user->allAccessibleBranches()
            ->filter(fn (Branch $branch): bool => $user->hasBranchPermission((int) $branch->id, 'manage-orders'))
            ->sortBy('name')
            ->values();
    }

    /**
     * @param  Collection<int, array<string, mixed>>  $menuItemsById
     * @return array<string, mixed>
     */
    private function mapPromoForPage(PromoVoucher $promo, Collection $menuItemsById): array
    {
        $campaignType = $promo->campaign_type instanceof PromoCampaignType
            ? $promo->campaign_type
            : PromoCampaignType::tryFrom((string) $promo->campaign_type) ?? PromoCampaignType::Voucher;

        return [
            'id' => (int) $promo->id,
            'branch_id' => $promo->branch_id !== null ? (int) $promo->branch_id : null,
            'code' => $promo->code,
            'name' => $promo->name,
            'description' => $promo->description,
            'campaign_type' => $campaignType->value,
            'campaign_label' => $campaignType->label(),
            'type' => $promo->type,
            'discount_value' => (float) $promo->discount_value,
            'max_discount_amount' => $promo->max_discount_amount !== null ? (float) $promo->max_discount_amount : null,
            'min_order_amount' => (float) $promo->min_order_amount,
            'usage_limit' => $promo->usage_limit,
            'usage_count' => (int) $promo->usage_count,
            'per_customer_limit' => $promo->per_customer_limit,
            'valid_from' => $promo->valid_from?->toDateString(),
            'valid_until' => $promo->valid_until?->toDateString(),
            'channel_scopes' => array_values($promo->channel_scopes ?? []),
            'priority' => (int) ($promo->priority ?? 100),
            'is_active' => (bool) $promo->is_active,
            'required_items' => collect($promo->trigger_config['required_items'] ?? [])
                ->map(function (array $item) use ($menuItemsById): array {
                    $menuItemId = (int) ($item['menu_item_id'] ?? 0);
                    $menuItem = $menuItemsById->get($menuItemId);

                    return [
                        'menu_item_id' => $menuItemId,
                        'menu_item_name' => $menuItem['name'] ?? 'Menu',
                        'quantity' => (int) ($item['quantity'] ?? 0),
                    ];
                })
                ->values()
                ->all(),
            'bundle_price' => (float) data_get($promo->reward_config, 'bundle_price', 0),
            'reward_menu_item_id' => ($rewardMenuItemId = data_get($promo->reward_config, 'reward_menu_item_id')) !== null
                ? (int) $rewardMenuItemId
                : null,
            'reward_quantity' => (int) data_get($promo->reward_config, 'reward_quantity', 1),
            'reward_discount_percent' => (float) data_get($promo->reward_config, 'discount_percent', 100),
            'required_completed_orders' => (int) data_get($promo->trigger_config, 'required_completed_orders', 0),
            'lookback_days' => ($lookbackDays = data_get($promo->trigger_config, 'lookback_days')) !== null
                ? (int) $lookbackDays
                : null,
        ];
    }

    private function canManagePromo(Request $request, PromoVoucher $promo, Branch $branch): bool
    {
        $user = $request->user();

        if ($user === null || ! $user->hasBranchPermission((int) $branch->id, 'manage-orders')) {
            return false;
        }

        if ((int) $promo->user_id !== (int) $branch->user_id) {
            return false;
        }

        return $promo->branch_id === null || (int) $promo->branch_id === (int) $branch->id;
    }

    private function canDeletePromo(Request $request, PromoVoucher $promo): bool
    {
        $user = $request->user();

        if ($user === null) {
            return false;
        }

        if ($promo->branch_id === null) {
            return (int) $promo->user_id === (int) $user->id;
        }

        return $user->hasBranchPermission((int) $promo->branch_id, 'manage-orders')
            && (int) $promo->user_id === (int) Branch::query()->whereKey($promo->branch_id)->value('user_id');
    }

    /**
     * @return array<string, mixed>
     */
    private function promoAttributes(SavePromoRequest $request, Branch $branch, ?PromoVoucher $promo = null): array
    {
        $campaignType = PromoCampaignType::from($request->validated('campaign_type'));
        $code = $request->validated('code');

        $triggerConfig = match ($campaignType) {
            PromoCampaignType::BundlePrice, PromoCampaignType::BuyXGetY => [
                'required_items' => collect($request->validated('required_items', []))
                    ->map(fn (array $item): array => [
                        'menu_item_id' => (int) $item['menu_item_id'],
                        'quantity' => (int) $item['quantity'],
                    ])
                    ->values()
                    ->all(),
            ],
            PromoCampaignType::RepeatVisit => array_filter([
                'required_completed_orders' => (int) $request->validated('required_completed_orders', 0),
                'lookback_days' => $request->validated('lookback_days') !== null
                    ? (int) $request->validated('lookback_days')
                    : null,
            ], fn ($value): bool => $value !== null && $value !== 0),
            default => null,
        };

        $rewardConfig = match ($campaignType) {
            PromoCampaignType::BundlePrice => [
                'bundle_price' => (float) $request->validated('bundle_price'),
            ],
            PromoCampaignType::BuyXGetY => [
                'reward_menu_item_id' => (int) $request->validated('reward_menu_item_id'),
                'reward_quantity' => (int) $request->validated('reward_quantity'),
                'discount_percent' => (float) $request->validated('reward_discount_percent', 100),
            ],
            default => null,
        };

        return [
            'user_id' => (int) $branch->user_id,
            'branch_id' => (int) $branch->id,
            'code' => $code !== null && $code !== ''
                ? strtoupper((string) $code)
                : ($promo?->code ?? $this->generateAutomaticCode($branch, $campaignType)),
            'name' => $request->validated('name'),
            'description' => $request->validated('description'),
            'campaign_type' => $campaignType->value,
            'type' => match ($campaignType) {
                PromoCampaignType::Voucher, PromoCampaignType::RepeatVisit => $request->validated('type'),
                PromoCampaignType::BuyXGetY => 'percent',
                PromoCampaignType::BundlePrice => 'nominal',
            },
            'discount_value' => match ($campaignType) {
                PromoCampaignType::Voucher, PromoCampaignType::RepeatVisit => (float) $request->validated('discount_value'),
                PromoCampaignType::BuyXGetY => (float) $request->validated('reward_discount_percent', 100),
                PromoCampaignType::BundlePrice => 0,
            },
            'max_discount_amount' => in_array($campaignType, [PromoCampaignType::Voucher, PromoCampaignType::RepeatVisit], true)
                ? $request->validated('max_discount_amount')
                : null,
            'min_order_amount' => (float) $request->validated('min_order_amount', 0),
            'usage_limit' => $request->validated('usage_limit'),
            'per_customer_limit' => $request->validated('per_customer_limit'),
            'valid_from' => $request->validated('valid_from'),
            'valid_until' => $request->validated('valid_until'),
            'channel_scopes' => $request->validated('channel_scopes', []),
            'trigger_config' => $triggerConfig,
            'reward_config' => $rewardConfig,
            'priority' => (int) $request->validated('priority', 100),
            'is_active' => (bool) $request->validated('is_active', true),
        ];
    }

    private function generateAutomaticCode(Branch $branch, PromoCampaignType $campaignType): string
    {
        $prefix = match ($campaignType) {
            PromoCampaignType::BundlePrice => 'BUNDLE',
            PromoCampaignType::BuyXGetY => 'BONUS',
            PromoCampaignType::RepeatVisit => 'BALIK',
            PromoCampaignType::Voucher => 'PROMO',
        };

        do {
            $candidate = sprintf('%s%s', $prefix, random_int(1000, 9999));
        } while (PromoVoucher::query()
            ->where('user_id', $branch->user_id)
            ->where('code', $candidate)
            ->exists());

        return $candidate;
    }
}
