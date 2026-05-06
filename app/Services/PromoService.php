<?php

namespace App\Services;

use App\Enums\OrderStatus;
use App\Enums\PromoCampaignType;
use App\Models\Branch;
use App\Models\MenuItem;
use App\Models\Order;
use App\Models\PromoVoucher;
use App\Support\CurrencyFormatter;
use App\Support\CustomerPhoneNormalizer;
use Illuminate\Support\Collection;
use Illuminate\Validation\ValidationException;

class PromoService
{
    /**
     * Resolve the best applicable promotion for an order.
     *
     * @param  Collection<int, array<string, mixed>>  $cartItems
     * @return array<string, mixed>|null
     */
    public function resolvePromotion(
        Branch $branch,
        Collection $cartItems,
        string $orderSource,
        ?string $customerPhone = null,
        ?string $promoCode = null,
    ): ?array {
        $normalizedPhone = CustomerPhoneNormalizer::normalize($customerPhone);

        if (filled($promoCode)) {
            return $this->resolveManualVoucher(
                $branch,
                $cartItems,
                $orderSource,
                $normalizedPhone,
                (string) $promoCode,
            );
        }

        return $this->resolveBestAutomaticPromotion(
            $branch,
            $cartItems,
            $orderSource,
            $normalizedPhone,
        );
    }

    /**
     * Record promo usage after order creation.
     */
    public function recordUsage(PromoVoucher $promo): void
    {
        $promo->increment('usage_count');
    }

    /**
     * Build active promo payload for frontend display and lightweight preview.
     *
     * @return Collection<int, array<string, mixed>>
     */
    public function buildActivePromoDisplayPayload(Branch $branch): Collection
    {
        $promos = $this->baseBranchPromoQuery($branch)
            ->where('is_active', true)
            ->get();

        $menuIds = $promos
            ->flatMap(function (PromoVoucher $promo): array {
                $requiredItems = collect($promo->trigger_config['required_items'] ?? [])
                    ->pluck('menu_item_id')
                    ->all();

                $rewardMenuItemId = data_get($promo->reward_config, 'reward_menu_item_id');

                return collect($requiredItems)
                    ->push($rewardMenuItemId)
                    ->filter(fn ($value): bool => is_numeric($value))
                    ->map(fn ($value): int => (int) $value)
                    ->all();
            })
            ->unique()
            ->values();

        $menuItems = MenuItem::query()
            ->where('branch_id', $branch->id)
            ->whereIn('id', $menuIds)
            ->get(['id', 'name', 'price'])
            ->keyBy('id');

        return $promos->map(function (PromoVoucher $promo) use ($branch, $menuItems): array {
            $campaignType = $this->campaignType($promo);
            $requiredItems = $this->normalizedRequiredItems($promo);
            $rewardMenuItemId = (int) data_get($promo->reward_config, 'reward_menu_item_id', 0);
            /** @var MenuItem|null $rewardMenuItem */
            $rewardMenuItem = $rewardMenuItemId > 0 ? $menuItems->get($rewardMenuItemId) : null;

            return [
                'id' => (int) $promo->id,
                'code' => $campaignType === PromoCampaignType::Voucher ? $promo->code : null,
                'name' => $promo->name,
                'description' => $promo->description,
                'campaign_type' => $campaignType->value,
                'campaign_label' => $campaignType->label(),
                'is_auto_applied' => $campaignType->isAutoApplied(),
                'min_order_amount' => (float) $promo->min_order_amount,
                'channel_scopes' => array_values($promo->channel_scopes ?? []),
                'required_items' => $requiredItems
                    ->map(function (array $item) use ($menuItems): array {
                        /** @var MenuItem|null $menuItem */
                        $menuItem = $menuItems->get($item['menu_item_id']);

                        return [
                            'menu_item_id' => $item['menu_item_id'],
                            'menu_item_name' => $menuItem?->name ?? 'Menu',
                            'quantity' => $item['quantity'],
                            'unit_price' => $menuItem !== null ? (float) $menuItem->price : 0.0,
                        ];
                    })
                    ->values()
                    ->all(),
                'bundle_price' => (float) data_get($promo->reward_config, 'bundle_price', 0),
                'reward_item' => $rewardMenuItem === null ? null : [
                    'menu_item_id' => (int) $rewardMenuItem->id,
                    'menu_item_name' => $rewardMenuItem->name,
                    'unit_price' => (float) $rewardMenuItem->price,
                    'quantity' => (int) data_get($promo->reward_config, 'reward_quantity', 1),
                    'discount_percent' => (float) data_get($promo->reward_config, 'discount_percent', 100),
                ],
                'repeat_requirement' => [
                    'required_completed_orders' => (int) data_get($promo->trigger_config, 'required_completed_orders', 0),
                    'lookback_days' => ($lookbackDays = data_get($promo->trigger_config, 'lookback_days')) !== null
                        ? (int) $lookbackDays
                        : null,
                ],
                'discount_type' => $promo->type,
                'discount_value' => (float) $promo->discount_value,
                'max_discount_amount' => $promo->max_discount_amount !== null ? (float) $promo->max_discount_amount : null,
                'summary' => $this->buildDisplaySummary($promo, $menuItems, $branch->currency_code),
            ];
        })->values();
    }

    /**
     * @param  Collection<int, array<string, mixed>>  $cartItems
     * @return array<string, mixed>|null
     */
    private function resolveManualVoucher(
        Branch $branch,
        Collection $cartItems,
        string $orderSource,
        ?string $normalizedPhone,
        string $promoCode,
    ): ?array {
        $promo = $this->baseBranchPromoQuery($branch)
            ->where('campaign_type', PromoCampaignType::Voucher->value)
            ->where('code', strtoupper($promoCode))
            ->first();

        if (! $promo instanceof PromoVoucher) {
            throw ValidationException::withMessages([
                'promo_code' => 'Promo code was not found for this branch.',
            ]);
        }

        $result = $this->evaluatePromotion(
            $promo,
            $branch,
            $cartItems,
            $orderSource,
            $normalizedPhone,
        );

        if ($result === null) {
            throw ValidationException::withMessages([
                'promo_code' => 'This promo does not meet the requirements or is no longer valid.',
            ]);
        }

        return $result;
    }

    /**
     * @param  Collection<int, array<string, mixed>>  $cartItems
     * @return array<string, mixed>|null
     */
    private function resolveBestAutomaticPromotion(
        Branch $branch,
        Collection $cartItems,
        string $orderSource,
        ?string $normalizedPhone,
    ): ?array {
        $results = $this->baseBranchPromoQuery($branch)
            ->whereIn('campaign_type', [
                PromoCampaignType::BundlePrice->value,
                PromoCampaignType::BuyXGetY->value,
                PromoCampaignType::RepeatVisit->value,
            ])
            ->where('is_active', true)
            ->get()
            ->map(fn (PromoVoucher $promo): ?array => $this->evaluatePromotion(
                $promo,
                $branch,
                $cartItems,
                $orderSource,
                $normalizedPhone,
            ))
            ->filter()
            ->values();

        if ($results->isEmpty()) {
            return null;
        }

        return $results
            ->sort(function (array $left, array $right): int {
                $leftPriority = (int) ($left['priority'] ?? 100);
                $rightPriority = (int) ($right['priority'] ?? 100);

                if ($leftPriority !== $rightPriority) {
                    return $leftPriority <=> $rightPriority;
                }

                $discountComparison = (float) ($right['discount_amount'] ?? 0) <=> (float) ($left['discount_amount'] ?? 0);
                if ($discountComparison !== 0) {
                    return $discountComparison;
                }

                return (int) ($left['promo_id'] ?? 0) <=> (int) ($right['promo_id'] ?? 0);
            })
            ->first();
    }

    /**
     * @param  Collection<int, array<string, mixed>>  $cartItems
     * @return array<string, mixed>|null
     */
    private function evaluatePromotion(
        PromoVoucher $promo,
        Branch $branch,
        Collection $cartItems,
        string $orderSource,
        ?string $normalizedPhone,
    ): ?array {
        $subtotal = round((float) $cartItems->sum(function (array $item): float {
            return ((float) ($item['unit_price'] ?? 0)) * ((int) ($item['quantity'] ?? 0));
        }), 2);

        if (! $promo->isValid()) {
            return null;
        }

        if (! $promo->supportsOrderSource($orderSource)) {
            return null;
        }

        if (! $promo->qualifiesForDiscount($subtotal)) {
            return null;
        }

        if (! $this->qualifiesPerCustomerLimit($promo, $branch, $normalizedPhone)) {
            return null;
        }

        return match ($this->campaignType($promo)) {
            PromoCampaignType::Voucher => $this->evaluateVoucherPromo($promo, $subtotal),
            PromoCampaignType::BundlePrice => $this->evaluateBundlePromo($promo, $cartItems),
            PromoCampaignType::BuyXGetY => $this->evaluateBuyXGetYPromo($promo, $branch, $cartItems),
            PromoCampaignType::RepeatVisit => $this->evaluateRepeatVisitPromo($promo, $branch, $subtotal, $normalizedPhone),
        };
    }

    private function evaluateVoucherPromo(PromoVoucher $promo, float $subtotal): ?array
    {
        $discountAmount = round($promo->calculateDiscount($subtotal), 2);

        if ($discountAmount <= 0) {
            return null;
        }

        return $this->buildPromotionResult(
            $promo,
            $discountAmount,
            [],
            'Voucher '.($promo->code !== '' ? $promo->code : $promo->name),
        );
    }

    /**
     * @param  Collection<int, array<string, mixed>>  $cartItems
     * @return array<string, mixed>|null
     */
    private function evaluateBundlePromo(PromoVoucher $promo, Collection $cartItems): ?array
    {
        $requiredItems = $this->normalizedRequiredItems($promo);

        if ($requiredItems->isEmpty()) {
            return null;
        }

        $quantityMap = $this->quantityMap($cartItems);
        $priceMap = $this->priceMap($cartItems);
        $bundleCount = $this->matchedBundleCount($requiredItems, $quantityMap);

        if ($bundleCount < 1) {
            return null;
        }

        $bundlePrice = round((float) data_get($promo->reward_config, 'bundle_price', 0), 2);
        if ($bundlePrice <= 0) {
            return null;
        }

        $regularPrice = round($requiredItems->sum(function (array $item) use ($priceMap, $bundleCount): float {
            $unitPrice = (float) ($priceMap[$item['menu_item_id']] ?? 0);

            return $unitPrice * $item['quantity'] * $bundleCount;
        }), 2);

        $discountAmount = round(max($regularPrice - ($bundlePrice * $bundleCount), 0), 2);

        if ($discountAmount <= 0) {
            return null;
        }

        return $this->buildPromotionResult(
            $promo,
            $discountAmount,
            [],
            sprintf('%s x%s', $promo->name, $bundleCount),
        );
    }

    /**
     * @param  Collection<int, array<string, mixed>>  $cartItems
     * @return array<string, mixed>|null
     */
    private function evaluateBuyXGetYPromo(PromoVoucher $promo, Branch $branch, Collection $cartItems): ?array
    {
        $requiredItems = $this->normalizedRequiredItems($promo);

        if ($requiredItems->isEmpty()) {
            return null;
        }

        $quantityMap = $this->quantityMap($cartItems);
        $bundleCount = $this->matchedBundleCount($requiredItems, $quantityMap);

        if ($bundleCount < 1) {
            return null;
        }

        $rewardMenuItemId = (int) data_get($promo->reward_config, 'reward_menu_item_id', 0);
        $rewardQuantity = max((int) data_get($promo->reward_config, 'reward_quantity', 1), 1);
        $discountPercent = max(min((float) data_get($promo->reward_config, 'discount_percent', 100), 100), 0);

        if ($rewardMenuItemId <= 0 || $discountPercent <= 0) {
            return null;
        }

        /** @var MenuItem|null $rewardMenuItem */
        $rewardMenuItem = MenuItem::query()
            ->where('branch_id', $branch->id)
            ->where('is_available', true)
            ->find($rewardMenuItemId, ['id', 'name', 'price']);

        if ($rewardMenuItem === null) {
            return null;
        }

        $totalRewardQuantity = $rewardQuantity * $bundleCount;
        $rewardUnitPrice = round((float) $rewardMenuItem->price, 2);
        $rewardLineSubtotal = round($rewardUnitPrice * $totalRewardQuantity, 2);
        $discountAmount = round($rewardLineSubtotal * ($discountPercent / 100), 2);

        if ($discountAmount <= 0) {
            return null;
        }

        $discountText = $discountPercent >= 100
            ? 'gratis'
            : sprintf('diskon %s%%', rtrim(rtrim(number_format($discountPercent, 2, '.', ''), '0'), '.'));

        return $this->buildPromotionResult(
            $promo,
            $discountAmount,
            [[
                'menu_item_id' => (int) $rewardMenuItem->id,
                'item_name' => $rewardMenuItem->name,
                'quantity' => $totalRewardQuantity,
                'unit_price' => $rewardUnitPrice,
                'line_subtotal' => $rewardLineSubtotal,
                'notes' => sprintf('Bonus promo: %s (%s)', $promo->name, $discountText),
            ]],
            sprintf('Bonus %sx %s', $totalRewardQuantity, $rewardMenuItem->name),
        );
    }

    private function evaluateRepeatVisitPromo(
        PromoVoucher $promo,
        Branch $branch,
        float $subtotal,
        ?string $normalizedPhone,
    ): ?array {
        if ($normalizedPhone === null) {
            return null;
        }

        $requiredCompletedOrders = max((int) data_get($promo->trigger_config, 'required_completed_orders', 0), 1);
        $lookbackDays = data_get($promo->trigger_config, 'lookback_days');

        $completedOrdersCount = Order::query()
            ->where('branch_id', $branch->id)
            ->where('customer_phone_normalized', $normalizedPhone)
            ->where('status', '!=', OrderStatus::Cancelled->value)
            ->where(function ($query): void {
                $query->whereNotNull('paid_at')
                    ->orWhere('status', OrderStatus::Completed->value);
            })
            ->when($lookbackDays !== null && (int) $lookbackDays > 0, function ($query) use ($lookbackDays): void {
                $query->where('placed_at', '>=', now()->subDays((int) $lookbackDays)->startOfDay());
            })
            ->count();

        if ($completedOrdersCount < $requiredCompletedOrders) {
            return null;
        }

        $discountAmount = round($promo->calculateDiscount($subtotal), 2);

        if ($discountAmount <= 0) {
            return null;
        }

        return $this->buildPromotionResult(
            $promo,
            $discountAmount,
            [],
            sprintf('Repeat order after %s transactions', $requiredCompletedOrders),
        );
    }

    private function qualifiesPerCustomerLimit(
        PromoVoucher $promo,
        Branch $branch,
        ?string $normalizedPhone,
    ): bool {
        if ($promo->per_customer_limit === null) {
            return true;
        }

        $campaignType = $this->campaignType($promo);
        if ($campaignType === PromoCampaignType::BundlePrice || $campaignType === PromoCampaignType::BuyXGetY) {
            return true;
        }

        if ($normalizedPhone === null) {
            return false;
        }

        $usedCount = Order::query()
            ->where('branch_id', $branch->id)
            ->where('promo_voucher_id', $promo->id)
            ->where('customer_phone_normalized', $normalizedPhone)
            ->where('status', '!=', OrderStatus::Cancelled->value)
            ->count();

        return $usedCount < $promo->per_customer_limit;
    }

    /**
     * @param  Collection<int, array<string, mixed>>  $cartItems
     * @return array<int, int>
     */
    private function quantityMap(Collection $cartItems): array
    {
        return $cartItems
            ->groupBy(fn (array $item): int => (int) ($item['menu_item_id'] ?? 0))
            ->map(fn (Collection $items): int => (int) $items->sum(fn (array $item): int => (int) ($item['quantity'] ?? 0)))
            ->filter(fn (int $quantity, int $menuItemId): bool => $menuItemId > 0 && $quantity > 0)
            ->all();
    }

    /**
     * @param  Collection<int, array<string, mixed>>  $cartItems
     * @return array<int, float>
     */
    private function priceMap(Collection $cartItems): array
    {
        return $cartItems
            ->mapWithKeys(fn (array $item): array => [
                (int) ($item['menu_item_id'] ?? 0) => round((float) ($item['unit_price'] ?? 0), 2),
            ])
            ->filter(fn (float $price, int $menuItemId): bool => $menuItemId > 0 && $price >= 0)
            ->all();
    }

    /**
     * @return Collection<int, array{menu_item_id:int, quantity:int}>
     */
    private function normalizedRequiredItems(PromoVoucher $promo): Collection
    {
        return collect($promo->trigger_config['required_items'] ?? [])
            ->map(function ($item): ?array {
                $menuItemId = (int) data_get($item, 'menu_item_id', 0);
                $quantity = max((int) data_get($item, 'quantity', 0), 0);

                if ($menuItemId <= 0 || $quantity <= 0) {
                    return null;
                }

                return [
                    'menu_item_id' => $menuItemId,
                    'quantity' => $quantity,
                ];
            })
            ->filter()
            ->values();
    }

    /**
     * @param  Collection<int, array{menu_item_id:int, quantity:int}>  $requiredItems
     * @param  array<int, int>  $quantityMap
     */
    private function matchedBundleCount(Collection $requiredItems, array $quantityMap): int
    {
        return (int) $requiredItems
            ->map(function (array $item) use ($quantityMap): int {
                $cartQuantity = $quantityMap[$item['menu_item_id']] ?? 0;

                if ($cartQuantity <= 0) {
                    return 0;
                }

                return (int) floor($cartQuantity / $item['quantity']);
            })
            ->min();
    }

    private function campaignType(PromoVoucher $promo): PromoCampaignType
    {
        return $promo->campaign_type instanceof PromoCampaignType
            ? $promo->campaign_type
            : PromoCampaignType::tryFrom((string) $promo->campaign_type) ?? PromoCampaignType::Voucher;
    }

    /**
     * @param  array<int, MenuItem>|Collection<int, MenuItem>  $menuItems
     */
    private function buildDisplaySummary(PromoVoucher $promo, Collection $menuItems, ?string $currencyCode): string
    {
        $campaignType = $this->campaignType($promo);
        $requiredItemsText = $this->normalizedRequiredItems($promo)
            ->map(function (array $item) use ($menuItems): string {
                /** @var MenuItem|null $menuItem */
                $menuItem = $menuItems->get($item['menu_item_id']);
                $menuItemName = $menuItem?->name ?? 'Menu';

                return sprintf('%sx %s', $item['quantity'], $menuItemName);
            })
            ->implode(', ');

        return match ($campaignType) {
            PromoCampaignType::Voucher => sprintf(
                'Code %s. Discount %s%s',
                $promo->code,
                $promo->type === 'nominal'
                    ? CurrencyFormatter::format($promo->discount_value, $currencyCode)
                    : rtrim(rtrim(number_format((float) $promo->discount_value, 2, '.', ''), '0'), '.').'%',
                $promo->max_discount_amount !== null
                    ? ' max. '.CurrencyFormatter::format($promo->max_discount_amount, $currencyCode)
                    : '',
            ),
            PromoCampaignType::BundlePrice => sprintf(
                '%s for %s',
                $requiredItemsText,
                CurrencyFormatter::format(data_get($promo->reward_config, 'bundle_price', 0), $currencyCode),
            ),
            PromoCampaignType::BuyXGetY => sprintf(
                'Buy %s, get %sx %s',
                $requiredItemsText,
                (int) data_get($promo->reward_config, 'reward_quantity', 1),
                $menuItems->get((int) data_get($promo->reward_config, 'reward_menu_item_id'))?->name ?? 'Bonus menu item',
            ),
            PromoCampaignType::RepeatVisit => sprintf(
                'After %s paid transactions, get %s off',
                (int) data_get($promo->trigger_config, 'required_completed_orders', 0),
                $promo->type === 'nominal'
                    ? CurrencyFormatter::format($promo->discount_value, $currencyCode)
                    : rtrim(rtrim(number_format((float) $promo->discount_value, 2, '.', ''), '0'), '.').'%',
            ),
        };
    }

    /**
     * @param  array<int, array<string, mixed>>  $bonusItems
     * @return array<string, mixed>
     */
    private function buildPromotionResult(
        PromoVoucher $promo,
        float $discountAmount,
        array $bonusItems,
        string $summary,
    ): array {
        return [
            'promo' => $promo,
            'promo_id' => (int) $promo->id,
            'code' => $promo->code,
            'name' => $promo->name,
            'campaign_type' => $this->campaignType($promo)->value,
            'discount_amount' => round($discountAmount, 2),
            'bonus_items' => $bonusItems,
            'summary' => $summary,
            'priority' => (int) ($promo->priority ?? 100),
        ];
    }

    private function baseBranchPromoQuery(Branch $branch)
    {
        return PromoVoucher::query()
            ->where('user_id', $branch->user_id)
            ->where(function ($query) use ($branch): void {
                $query->whereNull('branch_id')
                    ->orWhere('branch_id', $branch->id);
            })
            ->where(function ($query): void {
                $query->whereNull('valid_from')
                    ->orWhere('valid_from', '<=', now());
            })
            ->where(function ($query): void {
                $query->whereNull('valid_until')
                    ->orWhere('valid_until', '>=', now());
            })
            ->orderBy('priority')
            ->orderByDesc('valid_from');
    }
}
