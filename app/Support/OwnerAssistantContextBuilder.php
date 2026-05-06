<?php

namespace App\Support;

use App\Enums\OrderSource;
use App\Enums\OrderStatus;
use App\Enums\PromoCampaignType;
use App\Enums\StockTransactionType;
use App\Models\Branch;
use App\Models\DiningTable;
use App\Models\Ingredient;
use App\Models\MenuCategory;
use App\Models\MenuItem;
use App\Models\Order;
use App\Models\OrderItem;
use App\Models\Payment;
use App\Models\PromoVoucher;
use App\Models\Recipe;
use App\Models\StockTransaction;
use App\Models\Supplier;
use App\Models\TaxServiceChargeConfiguration;
use App\Models\User;
use Carbon\CarbonImmutable;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Relations\MorphTo;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

class OwnerAssistantContextBuilder
{
    private const DINING_TABLE_CONTEXT_LIMIT = 80;

    private const MENU_CATEGORY_CONTEXT_LIMIT = 60;

    private const MENU_ITEM_CONTEXT_LIMIT = 160;

    private const PROMO_CONTEXT_LIMIT = 80;

    private const SUPPLY_SUPPLIER_CONTEXT_LIMIT = 80;

    private const SUPPLY_INGREDIENT_CONTEXT_LIMIT = 160;

    private const SUPPLY_RECIPE_CONTEXT_LIMIT = 120;

    /**
     * Build owner assistant context that follows the active dashboard scope.
     */
    public function build(
        User $user,
        string $period = '7d',
        ?int $branchId = null,
        bool $includeAllBranches = false,
    ): array {
        $now = CarbonImmutable::now();
        [$periodStart, $periodEnd, $periodMeta] = $this->resolvePeriod($period, $now);

        $accessibleBranches = $this->accessibleBranches($user);
        [$scopedBranches, $selectedBranch, $scopeNotes] = $this->resolveScopedBranches(
            $accessibleBranches,
            $branchId,
            $includeAllBranches,
        );

        $notes = collect($scopeNotes);
        $scopedBranchIds = $scopedBranches
            ->pluck('id')
            ->map(fn (mixed $branchId): int => (int) $branchId)
            ->values()
            ->all();

        $supplyChainBranchIds = $scopedBranches
            ->filter(fn (Branch $branch): bool => $user->hasBranchPermission($branch, 'manage-supply-chain'))
            ->pluck('id')
            ->map(fn (mixed $branchId): int => (int) $branchId)
            ->values()
            ->all();

        $context = [
            'user' => [
                'id' => $user->id,
                'name' => $user->name,
                'email' => $user->email,
            ],
            'generated_at' => $now->toIso8601String(),
            'period' => $periodMeta,
            'scope' => [
                'mode' => $includeAllBranches ? 'all_accessible_branches' : 'single_branch',
                'label' => $includeAllBranches
                    ? 'All accessible branches'
                    : ($selectedBranch?->name ?? 'Active branch'),
                'selected_branch' => $selectedBranch === null ? null : [
                    'id' => (int) $selectedBranch->id,
                    'name' => $selectedBranch->name,
                    'slug' => $selectedBranch->slug,
                    'currency_code' => $selectedBranch->currency_code,
                    'is_active' => (bool) $selectedBranch->is_active,
                ],
                'accessible_branches' => $accessibleBranches
                    ->map(fn (Branch $branch): array => [
                        'id' => (int) $branch->id,
                        'name' => $branch->name,
                        'slug' => $branch->slug,
                        'currency_code' => $branch->currency_code,
                        'is_active' => (bool) $branch->is_active,
                    ])
                    ->values()
                    ->all(),
                'scoped_branches' => $scopedBranches
                    ->map(fn (Branch $branch): array => [
                        'id' => (int) $branch->id,
                        'name' => $branch->name,
                        'slug' => $branch->slug,
                        'currency_code' => $branch->currency_code,
                        'is_active' => (bool) $branch->is_active,
                    ])
                    ->values()
                    ->all(),
            ],
            'permissions' => [
                'can_compare_branches' => $includeAllBranches && $scopedBranches->count() > 1,
                'can_view_reports_in_scope' => $scopedBranches->contains(
                    fn (Branch $branch): bool => $user->hasBranchPermission($branch, 'view-reports'),
                ),
                'can_manage_supply_chain_in_scope' => $scopedBranches->contains(
                    fn (Branch $branch): bool => $user->hasBranchPermission($branch, 'manage-supply-chain'),
                ),
                'can_manage_tax_settings_in_scope' => $scopedBranches->contains(
                    fn (Branch $branch): bool => $user->hasBranchPermission($branch, 'manage-tax-settings'),
                ),
            ],
            'feature_catalog' => $this->buildFeatureCatalog(),
            'dashboard' => ['available' => false],
            'sales_report' => ['available' => false],
            'payments' => ['available' => false],
            'dining_tables' => ['available' => false],
            'menu' => ['available' => false],
            'promos' => ['available' => false],
            'tax_service_charge' => ['available' => false],
            'supply_chain' => ['available' => false],
            'notes' => [],
        ];

        if ($scopedBranchIds === []) {
            $notes->push('No branch is available as AI context for this user.');
            $context['notes'] = $notes->unique()->values()->all();

            return $context;
        }

        $context['dashboard'] = $this->buildDashboardSnapshot($scopedBranches, $scopedBranchIds, $now);
        $context['sales_report'] = $this->buildSalesSnapshot(
            $scopedBranches,
            $scopedBranchIds,
            $periodStart,
            $periodEnd,
        );
        $context['payments'] = $this->buildPaymentsSnapshot($scopedBranchIds, $periodStart, $periodEnd);
        $context['dining_tables'] = $this->buildDiningTableSnapshot($scopedBranchIds);
        $context['menu'] = $this->buildMenuSnapshot($scopedBranchIds);
        $context['promos'] = $this->buildPromoSnapshot($user, $now, $scopedBranchIds);
        $context['tax_service_charge'] = $this->buildTaxSnapshot($scopedBranches);
        $context['supply_chain'] = $this->buildSupplyChainSnapshot(
            $supplyChainBranchIds,
            $periodStart,
            $periodEnd,
        );

        if ($supplyChainBranchIds === []) {
            $notes->push('Supply chain data is excluded from this context because the user does not have manage-supply-chain access in the active branch scope.');
        }

        if (($context['promos']['available'] ?? false) === false && filled($context['promos']['reason'] ?? null)) {
            $notes->push((string) $context['promos']['reason']);
        }

        if (($context['promos']['scope'] ?? null) === 'owner_level_filtered_to_scope') {
            $notes->push('Promo data in the AI context includes owner-level promos and promos related to the active branch scope only.');
        }

        $notes->push('Owner AI Assistant can provide insights, generate report charts, and run limited create/update actions for branches, dining tables, menus, and promos through tools that enforce tenant scope and permissions.');

        $context['notes'] = $notes
            ->filter(fn (mixed $note): bool => filled($note))
            ->unique()
            ->values()
            ->all();

        return $context;
    }

    /**
     * Resolve the requested time window.
     *
     * @return array{0: CarbonImmutable, 1: CarbonImmutable, 2: array<string, mixed>}
     */
    private function resolvePeriod(string $period, CarbonImmutable $now): array
    {
        $today = $now->startOfDay();
        $startDate = match ($period) {
            'today' => $today,
            '30d' => $today->subDays(29),
            default => $today->subDays(6),
        };

        return [
            $startDate,
            $now->endOfDay(),
            [
                'key' => $period,
                'label' => match ($period) {
                    'today' => 'Today',
                    '30d' => 'Last 30 days',
                    default => 'Last 7 days',
                },
                'start_date' => $startDate->toDateString(),
                'end_date' => $today->toDateString(),
                'days' => $startDate->diffInDays($today) + 1,
            ],
        ];
    }

    /**
     * Resolve branches that AI is allowed to read.
     *
     * @return Collection<int, Branch>
     */
    private function accessibleBranches(User $user): Collection
    {
        return Branch::query()
            ->where(function (Builder $query) use ($user): void {
                $query->where('user_id', $user->id)
                    ->orWhereHas('members', fn (Builder $memberQuery) => $memberQuery->where('user_id', $user->id));
            })
            ->orderBy('name')
            ->get(['id', 'user_id', 'name', 'slug', 'currency_code', 'is_active']);
    }

    /**
     * Resolve the current branch scope from the active dashboard filter.
     *
     * @param  Collection<int, Branch>  $accessibleBranches
     * @return array{0: Collection<int, Branch>, 1: ?Branch, 2: array<int, string>}
     */
    private function resolveScopedBranches(
        Collection $accessibleBranches,
        ?int $branchId,
        bool $includeAllBranches,
    ): array {
        $notes = [];

        if ($accessibleBranches->isEmpty()) {
            return [collect(), null, $notes];
        }

        if ($includeAllBranches) {
            return [$accessibleBranches->values(), null, $notes];
        }

        /** @var Branch|null $selectedBranch */
        $selectedBranch = $branchId !== null
            ? $accessibleBranches->firstWhere('id', $branchId)
            : $accessibleBranches->first();

        if ($selectedBranch === null) {
            /** @var Branch|null $selectedBranch */
            $selectedBranch = $accessibleBranches->first();

            if ($branchId !== null) {
                $notes[] = 'The requested branch is not accessible. AI context was moved to the default accessible branch.';
            }
        }

        $scopedBranches = $selectedBranch === null
            ? collect()
            : $accessibleBranches
                ->where('id', (int) $selectedBranch->id)
                ->values();

        return [$scopedBranches, $selectedBranch, $notes];
    }

    /**
     * Build a compact feature catalog so the model stops referring to legacy QRasa flows.
     *
     * @return array<string, mixed>
     */
    private function buildFeatureCatalog(): array
    {
        return [
            'tenancy_model' => 'QRasa now uses user scope plus accessible branches. The legacy current_team/team route is no longer the main tenant context.',
            'assistant_mode' => 'tool_enabled_with_guardrails',
            'implemented_modules' => [
                'Branches and branch members',
                'Global roles and branch role permissions',
                'Dining tables and per-table QR tokens',
                'Menus, menu stock, stock resets, and customization options',
                'Customer QR ordering',
                'Cashier orders with dine-in, take away, Gojek, and Grab sources',
                'Kitchen board and real-time order status flow',
                'Payments, transaction status, and receipts',
                'Sales reports and branch performance',
                'Promos and vouchers',
                'Tax and service charge per branch',
                'Supply chain: suppliers, ingredients, recipes, stock transactions, and reports',
            ],
            'order_status_flow' => collect(OrderStatus::cases())
                ->map(fn (OrderStatus $status): array => [
                    'key' => $status->value,
                    'label' => $status->label(),
                ])
                ->values()
                ->all(),
            'order_channels' => [
                ['key' => 'qr', 'label' => 'QR Menu'],
                ['key' => 'cashier', 'label' => 'Cashier'],
            ],
            'order_sources' => collect(OrderSource::cases())
                ->map(fn (OrderSource $source): array => [
                    'key' => $source->value,
                    'label' => $source->label(),
                ])
                ->values()
                ->all(),
        ];
    }

    /**
     * Build dashboard-aligned operational metrics.
     *
     * @param  Collection<int, Branch>  $scopedBranches
     * @param  array<int, int>  $scopedBranchIds
     * @return array<string, mixed>
     */
    private function buildDashboardSnapshot(
        Collection $scopedBranches,
        array $scopedBranchIds,
        CarbonImmutable $now,
    ): array {
        $todayStart = $now->startOfDay();
        $todayEnd = $now->endOfDay();
        $yesterdayStart = $todayStart->subDay();
        $yesterdayEnd = $todayEnd->subDay();
        $trendStart = $todayStart->subDays(6);
        $trendEnd = $todayEnd;
        $hourlyStart = $now->subHours(11)->startOfHour();
        $hourlyEnd = $now->endOfHour();

        $incomingStatuses = [
            OrderStatus::New->value,
            OrderStatus::Confirmed->value,
        ];
        $queueStatuses = [
            OrderStatus::Preparing->value,
            OrderStatus::Ready->value,
        ];
        $activeStatuses = collect(OrderStatus::active())
            ->map(fn (OrderStatus $status): string => $status->value)
            ->all();

        $incomingOrders = Order::query()
            ->whereIn('branch_id', $scopedBranchIds)
            ->whereIn('status', $incomingStatuses)
            ->count();

        $incomingToday = Order::query()
            ->whereIn('branch_id', $scopedBranchIds)
            ->whereIn('status', $incomingStatuses)
            ->whereBetween(DB::raw('COALESCE(placed_at, created_at)'), [$todayStart, $todayEnd])
            ->count();

        $incomingYesterday = Order::query()
            ->whereIn('branch_id', $scopedBranchIds)
            ->whereIn('status', $incomingStatuses)
            ->whereBetween(DB::raw('COALESCE(placed_at, created_at)'), [$yesterdayStart, $yesterdayEnd])
            ->count();

        $incomingDeltaPercent = $incomingYesterday > 0
            ? round((($incomingToday - $incomingYesterday) / $incomingYesterday) * 100, 1)
            : null;

        $kitchenQueue = Order::query()
            ->whereIn('branch_id', $scopedBranchIds)
            ->whereIn('status', $queueStatuses)
            ->count();

        $criticalReadyOrders = Order::query()
            ->whereIn('branch_id', $scopedBranchIds)
            ->where('status', OrderStatus::Ready->value)
            ->count();

        $tableStatusBreakdown = DiningTable::query()
            ->whereIn('branch_id', $scopedBranchIds)
            ->selectRaw('status, COUNT(*) as total')
            ->groupBy('status')
            ->pluck('total', 'status');

        $totalTables = (int) $tableStatusBreakdown->sum();
        $activeTables = (int) ($tableStatusBreakdown['occupied'] ?? 0);

        $grossToday = round((float) Payment::query()
            ->where('status', 'paid')
            ->whereHas('order', fn (Builder $query) => $query->whereIn('branch_id', $scopedBranchIds))
            ->whereBetween(DB::raw('COALESCE(paid_at, created_at)'), [$todayStart, $todayEnd])
            ->sum('amount'), 2);

        $completedTodayOrders = Order::query()
            ->whereIn('branch_id', $scopedBranchIds)
            ->where('status', OrderStatus::Completed->value)
            ->whereBetween('updated_at', [$todayStart, $todayEnd])
            ->get(['placed_at', 'updated_at']);

        $completedTodayCount = $completedTodayOrders->count();
        $onTimeCompletedCount = $completedTodayOrders
            ->filter(fn (Order $order): bool => $order->placed_at !== null
                && $order->updated_at !== null
                && $order->placed_at->diffInMinutes($order->updated_at) <= 12)
            ->count();

        $orderSlaPercent = $completedTodayCount > 0
            ? round(($onTimeCompletedCount / $completedTodayCount) * 100, 1)
            : null;

        $hourlyOrderRows = Order::query()
            ->whereIn('branch_id', $scopedBranchIds)
            ->where('status', '!=', OrderStatus::Cancelled->value)
            ->whereBetween(DB::raw('COALESCE(placed_at, created_at)'), [$hourlyStart, $hourlyEnd])
            ->get(['placed_at', 'created_at'])
            ->groupBy(function (Order $order): string {
                return ($order->placed_at ?? $order->created_at ?? CarbonImmutable::now())
                    ->copy()
                    ->startOfHour()
                    ->format('Y-m-d H:00:00');
            });

        $hourlyOrders = collect();
        $hourCursor = $hourlyStart;

        while ($hourCursor->lte($hourlyEnd)) {
            $key = $hourCursor->format('Y-m-d H:00:00');

            $hourlyOrders->push([
                'hour' => $key,
                'label' => $hourCursor->format('H.i'),
                'orders_count' => $hourlyOrderRows->has($key)
                    ? $hourlyOrderRows->get($key)?->count() ?? 0
                    : 0,
            ]);

            $hourCursor = $hourCursor->addHour();
        }

        $liveOrders = Order::query()
            ->whereIn('branch_id', $scopedBranchIds)
            ->whereIn('status', $activeStatuses)
            ->with([
                'branch:id,name',
                'diningTable:id,code',
                'items:id,order_id,item_name,quantity',
            ])
            ->orderByDesc('id')
            ->take(5)
            ->get()
            ->map(function (Order $order): array {
                $orderSourceValue = $order->order_source instanceof OrderSource
                    ? $order->order_source->value
                    : (string) $order->order_source;

                return [
                    'order_number' => $order->order_number,
                    'branch_name' => $order->branch?->name,
                    'table_code' => $order->diningTable?->code,
                    'channel' => $order->channel,
                    'channel_label' => $this->channelLabel($order->channel),
                    'order_source' => $orderSourceValue !== ''
                        ? $orderSourceValue
                        : $this->fallbackOrderSource($order->channel),
                    'order_source_label' => $this->orderSourceLabel(
                        $orderSourceValue !== '' ? $orderSourceValue : null,
                        $order->channel,
                    ),
                    'status' => $order->status,
                    'status_label' => $this->statusLabel($order->status),
                    'items_summary' => $order->items
                        ->take(3)
                        ->map(fn ($item): string => sprintf('%s x%d', $item->item_name, $item->quantity))
                        ->implode(', '),
                    'placed_at' => $order->placed_at?->toIso8601String(),
                ];
            })
            ->values()
            ->all();

        $statusBreakdown = Order::query()
            ->whereIn('branch_id', $scopedBranchIds)
            ->whereIn('status', $activeStatuses)
            ->selectRaw('status, COUNT(*) as total')
            ->groupBy('status')
            ->pluck('total', 'status');

        $activeOrdersTotal = (int) $statusBreakdown->sum();

        $statusProgress = collect(OrderStatus::active())
            ->map(function (OrderStatus $status) use ($statusBreakdown, $activeOrdersTotal): array {
                $count = (int) ($statusBreakdown[$status->value] ?? 0);

                return [
                    'status' => $status->value,
                    'label' => $status->label(),
                    'count' => $count,
                    'share_percent' => $this->percentage($count, $activeOrdersTotal),
                ];
            })
            ->values()
            ->all();

        $channelBreakdown = Order::query()
            ->selectRaw('channel, COUNT(*) as orders_count, SUM(total_amount) as gross_revenue')
            ->whereIn('branch_id', $scopedBranchIds)
            ->where('status', '!=', OrderStatus::Cancelled->value)
            ->whereBetween(DB::raw('COALESCE(placed_at, created_at)'), [$trendStart, $trendEnd])
            ->groupBy('channel')
            ->orderByDesc('orders_count')
            ->get()
            ->map(fn ($row): array => [
                'channel' => (string) $row->channel,
                'label' => $this->channelLabel((string) $row->channel),
                'orders_count' => (int) $row->orders_count,
                'gross_revenue' => round((float) $row->gross_revenue, 2),
            ])
            ->values()
            ->all();

        $branchOrderRows = Order::query()
            ->selectRaw('branch_id, COUNT(*) as orders_count')
            ->whereIn('branch_id', $scopedBranchIds)
            ->where('status', '!=', OrderStatus::Cancelled->value)
            ->whereBetween(DB::raw('COALESCE(placed_at, created_at)'), [$trendStart, $trendEnd])
            ->groupBy('branch_id')
            ->pluck('orders_count', 'branch_id');

        $branchRevenueRows = Order::query()
            ->selectRaw('branch_id, SUM(total_amount) as gross_revenue')
            ->whereIn('branch_id', $scopedBranchIds)
            ->whereNotNull('paid_at')
            ->whereBetween('paid_at', [$trendStart, $trendEnd])
            ->groupBy('branch_id')
            ->pluck('gross_revenue', 'branch_id');

        $branchPerformance = $scopedBranches
            ->map(function (Branch $branch) use ($branchOrderRows, $branchRevenueRows): array {
                return [
                    'branch_id' => (int) $branch->id,
                    'branch_name' => $branch->name,
                    'orders_count' => (int) ($branchOrderRows[$branch->id] ?? 0),
                    'gross_revenue' => round((float) ($branchRevenueRows[$branch->id] ?? 0), 2),
                ];
            })
            ->sortByDesc('gross_revenue')
            ->values()
            ->all();

        return [
            'available' => true,
            'window' => [
                'label' => 'Today + last 7 days + last 12 hours',
                'today_date' => $todayStart->toDateString(),
                'trend_start_date' => $trendStart->toDateString(),
                'trend_end_date' => $trendEnd->toDateString(),
            ],
            'summary' => [
                'incoming_orders' => $incomingOrders,
                'incoming_delta_percent' => $incomingDeltaPercent,
                'kitchen_queue' => $kitchenQueue,
                'critical_ready_orders' => $criticalReadyOrders,
                'active_tables' => $activeTables,
                'total_tables' => $totalTables,
                'occupied_tables_percent' => $this->percentage($activeTables, $totalTables),
                'gross_today' => $grossToday,
                'order_sla_percent' => $orderSlaPercent,
                'sla_target_minutes' => 12,
            ],
            'table_status_breakdown' => [
                [
                    'status' => 'available',
                    'label' => 'Available',
                    'total' => (int) ($tableStatusBreakdown['available'] ?? 0),
                ],
                [
                    'status' => 'occupied',
                    'label' => 'Occupied',
                    'total' => (int) ($tableStatusBreakdown['occupied'] ?? 0),
                ],
                [
                    'status' => 'reserved',
                    'label' => 'Reserved',
                    'total' => (int) ($tableStatusBreakdown['reserved'] ?? 0),
                ],
                [
                    'status' => 'maintenance',
                    'label' => 'Maintenance',
                    'total' => (int) ($tableStatusBreakdown['maintenance'] ?? 0),
                ],
            ],
            'channel_breakdown_last_7_days' => $channelBreakdown,
            'branch_performance_last_7_days' => $branchPerformance,
            'hourly_orders_last_12_hours' => $hourlyOrders->all(),
            'peak_hours_last_12_hours' => $hourlyOrders
                ->sortByDesc('orders_count')
                ->take(3)
                ->values()
                ->all(),
            'status_progress' => $statusProgress,
            'live_orders' => $liveOrders,
        ];
    }

    /**
     * Build period-based sales and operations report.
     *
     * @param  Collection<int, Branch>  $scopedBranches
     * @param  array<int, int>  $scopedBranchIds
     * @return array<string, mixed>
     */
    private function buildSalesSnapshot(
        Collection $scopedBranches,
        array $scopedBranchIds,
        CarbonImmutable $periodStart,
        CarbonImmutable $periodEnd,
    ): array {
        $ordersAllQuery = Order::query()
            ->whereIn('branch_id', $scopedBranchIds)
            ->whereBetween(DB::raw('COALESCE(placed_at, created_at)'), [$periodStart, $periodEnd]);

        $ordersPlacedQuery = Order::query()
            ->whereIn('branch_id', $scopedBranchIds)
            ->where('status', '!=', OrderStatus::Cancelled->value)
            ->whereBetween(DB::raw('COALESCE(placed_at, created_at)'), [$periodStart, $periodEnd]);

        $paidOrdersQuery = Order::query()
            ->whereIn('branch_id', $scopedBranchIds)
            ->whereNotNull('paid_at')
            ->whereBetween('paid_at', [$periodStart, $periodEnd]);

        $grossRevenue = round((float) (clone $paidOrdersQuery)->sum('total_amount'), 2);
        $paidOrdersCount = (clone $paidOrdersQuery)->count();
        $totalOrdersCount = (clone $ordersPlacedQuery)->count();
        $cancelledOrdersCount = (clone $ordersAllQuery)
            ->where('status', OrderStatus::Cancelled->value)
            ->count();
        $totalOrdersIncludingCancelled = (clone $ordersAllQuery)->count();

        $trendRows = Order::query()
            ->selectRaw('DATE(paid_at) as report_date, COUNT(*) as orders_count, SUM(total_amount) as gross_revenue')
            ->whereIn('branch_id', $scopedBranchIds)
            ->whereNotNull('paid_at')
            ->whereBetween('paid_at', [$periodStart, $periodEnd])
            ->groupBy(DB::raw('DATE(paid_at)'))
            ->orderBy('report_date')
            ->get()
            ->keyBy('report_date');

        $trend = collect();
        $cursor = $periodStart->startOfDay();

        while ($cursor->lte($periodEnd)) {
            $key = $cursor->toDateString();
            $row = $trendRows->get($key);

            $trend->push([
                'date' => $key,
                'label' => $cursor->format('d M'),
                'orders_count' => (int) ($row->orders_count ?? 0),
                'gross_revenue' => round((float) ($row->gross_revenue ?? 0), 2),
            ]);

            $cursor = $cursor->addDay();
        }

        $channelBreakdown = (clone $ordersPlacedQuery)
            ->selectRaw('channel, COUNT(*) as orders_count, SUM(total_amount) as gross_revenue')
            ->groupBy('channel')
            ->orderByDesc('orders_count')
            ->get()
            ->map(function ($row) use ($totalOrdersCount): array {
                $ordersCount = (int) $row->orders_count;

                return [
                    'channel' => (string) $row->channel,
                    'label' => $this->channelLabel((string) $row->channel),
                    'orders_count' => $ordersCount,
                    'gross_revenue' => round((float) $row->gross_revenue, 2),
                    'share_percent' => $this->percentage($ordersCount, $totalOrdersCount),
                ];
            })
            ->values()
            ->all();

        $resolvedOrderSourceExpression = $this->resolvedOrderSourceExpression();

        $orderSourceBreakdown = (clone $ordersPlacedQuery)
            ->selectRaw("{$resolvedOrderSourceExpression} as order_source_key, COUNT(*) as orders_count, SUM(total_amount) as gross_revenue")
            ->groupBy(DB::raw($resolvedOrderSourceExpression))
            ->orderByDesc('orders_count')
            ->get()
            ->map(function ($row) use ($totalOrdersCount): array {
                $ordersCount = (int) $row->orders_count;

                return [
                    'order_source' => (string) $row->order_source_key,
                    'label' => $this->orderSourceLabel((string) $row->order_source_key),
                    'orders_count' => $ordersCount,
                    'gross_revenue' => round((float) $row->gross_revenue, 2),
                    'share_percent' => $this->percentage($ordersCount, $totalOrdersCount),
                ];
            })
            ->values()
            ->all();

        $statusBreakdown = (clone $ordersAllQuery)
            ->selectRaw('status, COUNT(*) as orders_count')
            ->groupBy('status')
            ->orderByDesc('orders_count')
            ->get()
            ->map(function ($row) use ($totalOrdersIncludingCancelled): array {
                $ordersCount = (int) $row->orders_count;

                return [
                    'status' => (string) $row->status,
                    'label' => $this->statusLabel((string) $row->status),
                    'orders_count' => $ordersCount,
                    'share_percent' => $this->percentage($ordersCount, $totalOrdersIncludingCancelled),
                ];
            })
            ->values()
            ->all();

        $topItems = OrderItem::query()
            ->selectRaw('item_name, SUM(quantity) as total_quantity, SUM(line_subtotal) as total_revenue')
            ->whereHas('order', function (Builder $query) use ($scopedBranchIds, $periodStart, $periodEnd): void {
                $query->whereIn('branch_id', $scopedBranchIds)
                    ->where('status', '!=', OrderStatus::Cancelled->value)
                    ->whereBetween(DB::raw('COALESCE(placed_at, created_at)'), [$periodStart, $periodEnd]);
            })
            ->groupBy('item_name')
            ->orderByDesc('total_quantity')
            ->orderByDesc('total_revenue')
            ->limit(5)
            ->get()
            ->map(fn ($row): array => [
                'item_name' => (string) $row->item_name,
                'total_quantity' => (int) $row->total_quantity,
                'total_revenue' => round((float) $row->total_revenue, 2),
            ])
            ->values()
            ->all();

        $branchOrderRows = Order::query()
            ->selectRaw('branch_id, COUNT(*) as orders_count')
            ->whereIn('branch_id', $scopedBranchIds)
            ->where('status', '!=', OrderStatus::Cancelled->value)
            ->whereBetween(DB::raw('COALESCE(placed_at, created_at)'), [$periodStart, $periodEnd])
            ->groupBy('branch_id')
            ->pluck('orders_count', 'branch_id');

        $branchRevenueRows = Order::query()
            ->selectRaw('branch_id, SUM(total_amount) as gross_revenue')
            ->whereIn('branch_id', $scopedBranchIds)
            ->whereNotNull('paid_at')
            ->whereBetween('paid_at', [$periodStart, $periodEnd])
            ->groupBy('branch_id')
            ->pluck('gross_revenue', 'branch_id');

        $branchComparison = $scopedBranches
            ->map(function (Branch $branch) use ($branchOrderRows, $branchRevenueRows): array {
                return [
                    'branch_id' => (int) $branch->id,
                    'branch_name' => $branch->name,
                    'orders_count' => (int) ($branchOrderRows[$branch->id] ?? 0),
                    'gross_revenue' => round((float) ($branchRevenueRows[$branch->id] ?? 0), 2),
                ];
            })
            ->sortByDesc('gross_revenue')
            ->values()
            ->all();

        return [
            'available' => true,
            'summary' => [
                'gross_revenue' => $grossRevenue,
                'total_orders' => $totalOrdersCount,
                'paid_orders' => $paidOrdersCount,
                'cancelled_orders' => $cancelledOrdersCount,
                'average_order_value' => $paidOrdersCount > 0
                    ? round($grossRevenue / $paidOrdersCount, 2)
                    : 0.0,
                'payment_rate_percent' => $this->percentage($paidOrdersCount, $totalOrdersCount),
                'tax_collected' => round((float) (clone $paidOrdersQuery)->sum('tax_amount'), 2),
                'service_collected' => round((float) (clone $paidOrdersQuery)->sum('service_amount'), 2),
            ],
            'channel_breakdown' => $channelBreakdown,
            'order_source_breakdown' => $orderSourceBreakdown,
            'status_breakdown' => $statusBreakdown,
            'top_items' => $topItems,
            'daily_trend' => $trend->all(),
            'branch_comparison' => $branchComparison,
        ];
    }

    /**
     * Build payment insight for the selected period.
     *
     * @param  array<int, int>  $scopedBranchIds
     * @return array<string, mixed>
     */
    private function buildPaymentsSnapshot(
        array $scopedBranchIds,
        CarbonImmutable $periodStart,
        CarbonImmutable $periodEnd,
    ): array {
        $paymentsInPeriod = Payment::query()
            ->whereHas('order', fn (Builder $query) => $query->whereIn('branch_id', $scopedBranchIds))
            ->whereBetween(DB::raw('COALESCE(paid_at, created_at)'), [$periodStart, $periodEnd]);

        $paidPayments = Payment::query()
            ->whereHas('order', fn (Builder $query) => $query->whereIn('branch_id', $scopedBranchIds))
            ->where('status', 'paid')
            ->whereBetween(DB::raw('COALESCE(paid_at, created_at)'), [$periodStart, $periodEnd]);

        $statusBreakdown = (clone $paymentsInPeriod)
            ->selectRaw('status, COUNT(*) as transactions_count, SUM(amount) as total_amount')
            ->groupBy('status')
            ->orderByDesc('transactions_count')
            ->get()
            ->map(function ($row): array {
                return [
                    'status' => (string) $row->status,
                    'label' => str((string) $row->status)->headline()->toString(),
                    'transactions_count' => (int) $row->transactions_count,
                    'total_amount' => round((float) ($row->total_amount ?? 0), 2),
                ];
            })
            ->values()
            ->all();

        $paidAmountTotal = round((float) (clone $paidPayments)->sum('amount'), 2);

        $methods = (clone $paidPayments)
            ->selectRaw('method, COUNT(*) as transactions_count, SUM(amount) as total_amount')
            ->groupBy('method')
            ->orderByDesc('total_amount')
            ->get()
            ->map(function ($row) use ($paidAmountTotal): array {
                $totalAmount = round((float) ($row->total_amount ?? 0), 2);

                return [
                    'method' => (string) $row->method,
                    'label' => $this->paymentMethodLabel((string) $row->method),
                    'transactions_count' => (int) $row->transactions_count,
                    'total_amount' => $totalAmount,
                    'share_percent' => $this->percentage($totalAmount, $paidAmountTotal),
                ];
            })
            ->values()
            ->all();

        $recentTransactions = Payment::query()
            ->with(['order:id,order_number,branch_id', 'order.branch:id,name'])
            ->whereHas('order', fn (Builder $query) => $query->whereIn('branch_id', $scopedBranchIds))
            ->whereBetween(DB::raw('COALESCE(paid_at, created_at)'), [$periodStart, $periodEnd])
            ->orderByRaw('COALESCE(paid_at, created_at) DESC')
            ->take(6)
            ->get()
            ->map(fn (Payment $payment): array => [
                'order_number' => $payment->order?->order_number,
                'branch_name' => $payment->order?->branch?->name,
                'status' => $payment->status,
                'status_label' => str($payment->status)->headline()->toString(),
                'method' => $payment->method,
                'method_label' => $this->paymentMethodLabel($payment->method),
                'amount' => round((float) $payment->amount, 2),
                'reference' => $payment->reference,
                'paid_at' => $payment->paid_at?->toIso8601String(),
                'created_at' => $payment->created_at?->toIso8601String(),
            ])
            ->values()
            ->all();

        return [
            'available' => true,
            'summary' => [
                'paid_transactions' => (clone $paidPayments)->count(),
                'paid_amount' => $paidAmountTotal,
                'pending_transactions' => (clone $paymentsInPeriod)->where('status', 'pending')->count(),
                'failed_transactions' => (clone $paymentsInPeriod)->where('status', 'failed')->count(),
                'refunded_transactions' => (clone $paymentsInPeriod)->where('status', 'refunded')->count(),
            ],
            'status_breakdown' => $statusBreakdown,
            'methods' => $methods,
            'recent_transactions' => $recentTransactions,
        ];
    }

    /**
     * Build table occupancy snapshot.
     *
     * @param  array<int, int>  $scopedBranchIds
     * @return array<string, mixed>
     */
    private function buildDiningTableSnapshot(array $scopedBranchIds): array
    {
        $activeStatuses = collect(OrderStatus::active())
            ->map(fn (OrderStatus $status): string => $status->value)
            ->all();

        $tables = DiningTable::query()
            ->whereIn('branch_id', $scopedBranchIds)
            ->with('branch:id,name')
            ->withCount([
                'orders as active_orders_count' => fn (Builder $query) => $query->whereIn('status', $activeStatuses),
            ])
            ->orderBy('branch_id')
            ->orderBy('code')
            ->get([
                'id',
                'branch_id',
                'code',
                'seats',
                'status',
            ]);

        $statusBreakdown = DiningTable::query()
            ->whereIn('branch_id', $scopedBranchIds)
            ->selectRaw('status, COUNT(*) as total')
            ->groupBy('status')
            ->pluck('total', 'status');

        $totalTables = (int) $statusBreakdown->sum();
        $occupiedTables = (int) ($statusBreakdown['occupied'] ?? 0);

        return [
            'available' => true,
            'summary' => [
                'total' => $totalTables,
                'available' => (int) ($statusBreakdown['available'] ?? 0),
                'occupied' => $occupiedTables,
                'reserved' => (int) ($statusBreakdown['reserved'] ?? 0),
                'maintenance' => (int) ($statusBreakdown['maintenance'] ?? 0),
                'occupancy_percent' => $this->percentage($occupiedTables, $totalTables),
            ],
            'tables' => $tables
                ->take(self::DINING_TABLE_CONTEXT_LIMIT)
                ->map(fn (DiningTable $table): array => [
                    'id' => (int) $table->id,
                    'branch_id' => (int) $table->branch_id,
                    'branch_name' => $table->branch?->name,
                    'code' => $table->code,
                    'seats' => (int) $table->seats,
                    'status' => $table->status,
                    'active_orders_count' => (int) $table->active_orders_count,
                ])
                ->values()
                ->all(),
            'tables_limit' => self::DINING_TABLE_CONTEXT_LIMIT,
            'tables_truncated' => $tables->count() > self::DINING_TABLE_CONTEXT_LIMIT,
        ];
    }

    /**
     * Build menu and availability snapshot.
     *
     * @param  array<int, int>  $scopedBranchIds
     * @return array<string, mixed>
     */
    private function buildMenuSnapshot(array $scopedBranchIds): array
    {
        $categories = MenuCategory::query()
            ->whereIn('branch_id', $scopedBranchIds)
            ->with('branch:id,name')
            ->withCount('menuItems')
            ->orderBy('branch_id')
            ->orderBy('sort_order')
            ->orderBy('name')
            ->get([
                'id',
                'branch_id',
                'name',
                'sort_order',
                'is_active',
            ]);

        $items = MenuItem::query()
            ->whereIn('branch_id', $scopedBranchIds)
            ->with(['branch:id,name', 'category:id,name'])
            ->orderBy('branch_id')
            ->orderBy('menu_category_id')
            ->orderBy('name')
            ->get([
                'id',
                'branch_id',
                'menu_category_id',
                'name',
                'description',
                'price',
                'is_available',
                'track_inventory',
                'stock_quantity',
                'stock_reset_frequency',
                'stock_reset_quantity',
                'customization_options',
                'spice_level_options',
                'soup_type_options',
            ]);

        $outOfStockItems = $items
            ->filter(fn (MenuItem $item): bool => (bool) $item->track_inventory && (int) ($item->stock_quantity ?? 0) <= 0)
            ->take(8)
            ->map(fn (MenuItem $item): array => [
                'name' => $item->name,
                'branch_name' => $item->branch?->name,
                'stock_quantity' => (int) ($item->stock_quantity ?? 0),
            ])
            ->values()
            ->all();

        $unavailableItems = $items
            ->filter(fn (MenuItem $item): bool => ! (bool) $item->is_available)
            ->take(8)
            ->map(fn (MenuItem $item): array => [
                'name' => $item->name,
                'branch_name' => $item->branch?->name,
            ])
            ->values()
            ->all();

        return [
            'available' => true,
            'summary' => [
                'categories_total' => $categories->count(),
                'items_total' => $items->count(),
                'available_items' => $items->where('is_available', true)->count(),
                'unavailable_items' => $items->where('is_available', false)->count(),
                'inventory_tracked_items' => $items->where('track_inventory', true)->count(),
                'out_of_stock_items' => count($outOfStockItems),
                'stock_reset_enabled_items' => $items->filter(
                    fn (MenuItem $item): bool => filled($item->stock_reset_frequency) && $item->stock_reset_quantity !== null,
                )->count(),
                'customization_enabled_items' => $items->filter(
                    fn (MenuItem $item): bool => ! empty($item->customization_options)
                        || ! empty($item->spice_level_options)
                        || ! empty($item->soup_type_options),
                )->count(),
            ],
            'category_catalog' => $categories
                ->take(self::MENU_CATEGORY_CONTEXT_LIMIT)
                ->map(fn (MenuCategory $category): array => [
                    'id' => (int) $category->id,
                    'branch_id' => (int) $category->branch_id,
                    'branch_name' => $category->branch?->name,
                    'name' => $category->name,
                    'sort_order' => (int) $category->sort_order,
                    'is_active' => (bool) $category->is_active,
                    'items_count' => (int) $category->menu_items_count,
                ])
                ->values()
                ->all(),
            'category_catalog_limit' => self::MENU_CATEGORY_CONTEXT_LIMIT,
            'category_catalog_truncated' => $categories->count() > self::MENU_CATEGORY_CONTEXT_LIMIT,
            'item_catalog' => $items
                ->take(self::MENU_ITEM_CONTEXT_LIMIT)
                ->map(fn (MenuItem $item): array => [
                    'id' => (int) $item->id,
                    'branch_id' => (int) $item->branch_id,
                    'branch_name' => $item->branch?->name,
                    'category_id' => $item->menu_category_id !== null ? (int) $item->menu_category_id : null,
                    'category_name' => $item->category?->name,
                    'name' => $item->name,
                    'description' => $this->trimContextText($item->description, 140),
                    'price' => round((float) $item->price, 2),
                    'is_available' => (bool) $item->is_available,
                    'track_inventory' => (bool) $item->track_inventory,
                    'stock_quantity' => $item->track_inventory ? (int) ($item->stock_quantity ?? 0) : null,
                    'stock_reset_frequency' => $item->stock_reset_frequency,
                    'stock_reset_quantity' => $item->stock_reset_quantity !== null ? (int) $item->stock_reset_quantity : null,
                    'has_customization' => ! empty($item->customization_options)
                        || ! empty($item->spice_level_options)
                        || ! empty($item->soup_type_options),
                ])
                ->values()
                ->all(),
            'item_catalog_limit' => self::MENU_ITEM_CONTEXT_LIMIT,
            'item_catalog_truncated' => $items->count() > self::MENU_ITEM_CONTEXT_LIMIT,
            'out_of_stock_items' => $outOfStockItems,
            'unavailable_items' => $unavailableItems,
        ];
    }

    /**
     * Build promo snapshot for the owner-level tenant.
     *
     * @param  array<int, int>  $scopedBranchIds
     * @return array<string, mixed>
     */
    private function buildPromoSnapshot(User $user, CarbonImmutable $now, array $scopedBranchIds): array
    {
        if (! Schema::hasColumn('promo_vouchers', 'user_id')) {
            return [
                'available' => false,
                'reason' => 'Promo data cannot be included in AI context yet because the promo table still uses a legacy schema without safe owner/user scope.',
            ];
        }

        $hasBranchScope = Schema::hasColumn('promo_vouchers', 'branch_id');
        $select = [
            'id',
            'code',
            'name',
            'description',
            'campaign_type',
            'type',
            'discount_value',
            'max_discount_amount',
            'min_order_amount',
            'usage_limit',
            'usage_count',
            'per_customer_limit',
            'valid_from',
            'valid_until',
            'channel_scopes',
            'priority',
            'is_active',
        ];

        if ($hasBranchScope) {
            $select[] = 'branch_id';
        }

        $promos = PromoVoucher::query()
            ->where('user_id', $user->id)
            ->when($hasBranchScope, function (Builder $query) use ($scopedBranchIds): void {
                $query
                    ->with('branch:id,name')
                    ->where(function (Builder $scopeQuery) use ($scopedBranchIds): void {
                        $scopeQuery->whereNull('branch_id');

                        if ($scopedBranchIds !== []) {
                            $scopeQuery->orWhereIn('branch_id', $scopedBranchIds);
                        }
                    });
            })
            ->orderBy('valid_until')
            ->get($select);

        $activePromos = $promos
            ->filter(fn (PromoVoucher $promo): bool => $promo->isValid())
            ->values();

        $expiringSoon = $activePromos
            ->filter(fn (PromoVoucher $promo): bool => $promo->valid_until !== null
                && $promo->valid_until->betweenIncluded($now, $now->addDays(7)))
            ->values();

        return [
            'available' => true,
            'scope' => $hasBranchScope ? 'owner_level_filtered_to_scope' : 'tenant_level',
            'summary' => [
                'total_promos' => $promos->count(),
                'active_promos' => $activePromos->count(),
                'inactive_promos' => $promos->where('is_active', false)->count(),
                'expiring_within_7_days' => $expiringSoon->count(),
                'total_usage' => (int) $promos->sum('usage_count'),
                'global_promos' => $hasBranchScope ? $promos->whereNull('branch_id')->count() : $promos->count(),
                'branch_scoped_promos' => $hasBranchScope ? $promos->whereNotNull('branch_id')->count() : 0,
            ],
            'promo_catalog' => $promos
                ->take(self::PROMO_CONTEXT_LIMIT)
                ->map(fn (PromoVoucher $promo): array => [
                    'id' => (int) $promo->id,
                    'branch_id' => $hasBranchScope && $promo->branch_id !== null ? (int) $promo->branch_id : null,
                    'branch_name' => $hasBranchScope ? $promo->branch?->name : null,
                    'scope_label' => $hasBranchScope && $promo->branch_id !== null ? $promo->branch?->name : 'All owner branches',
                    'code' => $promo->code,
                    'name' => $promo->name,
                    'description' => $this->trimContextText($promo->description, 140),
                    'campaign_type' => $promo->campaign_type instanceof PromoCampaignType
                        ? $promo->campaign_type->value
                        : (string) $promo->campaign_type,
                    'discount_type' => $promo->type,
                    'discount_value' => round((float) $promo->discount_value, 2),
                    'max_discount_amount' => $promo->max_discount_amount !== null ? round((float) $promo->max_discount_amount, 2) : null,
                    'min_order_amount' => round((float) $promo->min_order_amount, 2),
                    'usage_count' => (int) $promo->usage_count,
                    'usage_limit' => $promo->usage_limit !== null ? (int) $promo->usage_limit : null,
                    'per_customer_limit' => (int) $promo->per_customer_limit,
                    'channel_scopes' => $promo->channel_scopes ?? [],
                    'priority' => (int) $promo->priority,
                    'is_active' => (bool) $promo->is_active,
                    'is_valid_now' => $promo->isValid($now),
                    'valid_from' => $promo->valid_from?->toIso8601String(),
                    'valid_until' => $promo->valid_until?->toIso8601String(),
                ])
                ->values()
                ->all(),
            'promo_catalog_limit' => self::PROMO_CONTEXT_LIMIT,
            'promo_catalog_truncated' => $promos->count() > self::PROMO_CONTEXT_LIMIT,
            'active_promos' => $activePromos
                ->take(5)
                ->map(fn (PromoVoucher $promo): array => [
                    'branch_name' => $hasBranchScope ? $promo->branch?->name : null,
                    'scope_label' => $hasBranchScope && $promo->branch_id !== null ? $promo->branch?->name : 'All owner branches',
                    'code' => $promo->code,
                    'name' => $promo->name,
                    'type' => $promo->type,
                    'discount_value' => round((float) $promo->discount_value, 2),
                    'usage_count' => (int) $promo->usage_count,
                    'usage_limit' => $promo->usage_limit,
                    'valid_until' => $promo->valid_until?->toIso8601String(),
                ])
                ->values()
                ->all(),
            'top_used_promos' => $promos
                ->sortByDesc('usage_count')
                ->take(5)
                ->map(fn (PromoVoucher $promo): array => [
                    'code' => $promo->code,
                    'name' => $promo->name,
                    'usage_count' => (int) $promo->usage_count,
                    'is_active' => (bool) $promo->is_active,
                ])
                ->values()
                ->all(),
        ];
    }

    /**
     * Build tax and service charge snapshot per scoped branch.
     *
     * @param  Collection<int, Branch>  $scopedBranches
     * @return array<string, mixed>
     */
    private function buildTaxSnapshot(Collection $scopedBranches): array
    {
        $branchIds = $scopedBranches
            ->pluck('id')
            ->map(fn (mixed $branchId): int => (int) $branchId)
            ->values()
            ->all();

        $configurations = TaxServiceChargeConfiguration::query()
            ->whereIn('branch_id', $branchIds)
            ->get()
            ->keyBy('branch_id');

        $branches = $scopedBranches
            ->map(function (Branch $branch) use ($configurations): array {
                /** @var TaxServiceChargeConfiguration|null $configuration */
                $configuration = $configurations->get($branch->id);

                return [
                    'branch_id' => (int) $branch->id,
                    'branch_name' => $branch->name,
                    'configured' => $configuration !== null,
                    'tax_label' => $this->taxLabel($configuration, $branch->currency_code),
                    'service_label' => $this->serviceLabel($configuration, $branch->currency_code),
                    'is_tax_active' => (bool) ($configuration?->is_tax_active ?? false),
                    'is_service_charge_active' => (bool) ($configuration?->is_service_charge_active ?? false),
                ];
            })
            ->values();

        return [
            'available' => true,
            'summary' => [
                'configured_branches' => $branches->where('configured', true)->count(),
                'tax_active_branches' => $branches->where('is_tax_active', true)->count(),
                'service_active_branches' => $branches->where('is_service_charge_active', true)->count(),
            ],
            'branches' => $branches->all(),
        ];
    }

    /**
     * Build supply chain snapshot for branches where the user can manage it.
     *
     * @param  array<int, int>  $branchIds
     * @return array<string, mixed>
     */
    private function buildSupplyChainSnapshot(
        array $branchIds,
        CarbonImmutable $periodStart,
        CarbonImmutable $periodEnd,
    ): array {
        if ($branchIds === []) {
            return [
                'available' => false,
                'reason' => 'No scoped branches with supply chain access.',
            ];
        }

        $ingredients = Ingredient::query()
            ->whereIn('branch_id', $branchIds)
            ->with(['supplier:id,name', 'branch:id,name'])
            ->orderBy('name')
            ->get([
                'id',
                'branch_id',
                'supplier_id',
                'name',
                'unit',
                'unit_cost',
                'stock_quantity',
                'min_stock_level',
                'reorder_quantity',
                'is_active',
            ]);

        $stockValue = round((float) $ingredients->sum(
            fn (Ingredient $ingredient): float => round((float) $ingredient->stock_quantity, 3)
                * round((float) $ingredient->unit_cost, 2),
        ), 2);

        $lowStockItems = $ingredients
            ->filter(fn (Ingredient $ingredient): bool => (bool) $ingredient->is_active
                && round((float) $ingredient->stock_quantity, 3) <= round((float) $ingredient->min_stock_level, 3))
            ->map(function (Ingredient $ingredient): array {
                $stockQuantity = round((float) $ingredient->stock_quantity, 3);
                $minStockLevel = round((float) $ingredient->min_stock_level, 3);
                $reorderQuantity = round((float) $ingredient->reorder_quantity, 3);
                $requiredGap = max(round($minStockLevel - $stockQuantity, 3), 0);
                $recommendedReorderQuantity = $reorderQuantity > 0 ? $reorderQuantity : $requiredGap;
                $unitCost = round((float) $ingredient->unit_cost, 2);

                return [
                    'id' => (int) $ingredient->id,
                    'branch_id' => (int) $ingredient->branch_id,
                    'branch_name' => $ingredient->branch?->name,
                    'ingredient_name' => $ingredient->name,
                    'supplier_id' => $ingredient->supplier_id !== null ? (int) $ingredient->supplier_id : null,
                    'supplier_name' => $ingredient->supplier?->name,
                    'stock_quantity' => $stockQuantity,
                    'min_stock_level' => $minStockLevel,
                    'recommended_reorder_quantity' => round($recommendedReorderQuantity, 3),
                    'unit' => $ingredient->unit,
                    'estimated_restock_value' => round($recommendedReorderQuantity * $unitCost, 2),
                ];
            })
            ->sortByDesc(fn (array $item): float => (float) $item['estimated_restock_value'])
            ->take(8)
            ->values();

        $suppliers = Supplier::query()
            ->whereIn('branch_id', $branchIds)
            ->with('branch:id,name')
            ->withCount('ingredients')
            ->orderBy('name')
            ->get(['id', 'branch_id', 'name', 'contact_person', 'phone', 'email', 'payment_terms', 'is_active']);

        $supplierOverview = $suppliers
            ->map(fn (Supplier $supplier): array => [
                'id' => (int) $supplier->id,
                'branch_id' => (int) $supplier->branch_id,
                'branch_name' => $supplier->branch?->name,
                'supplier_name' => $supplier->name,
                'is_active' => (bool) $supplier->is_active,
                'ingredients_count' => (int) $supplier->ingredients_count,
            ])
            ->sortByDesc('ingredients_count')
            ->take(6)
            ->values()
            ->all();

        $recipeCatalog = Recipe::query()
            ->whereIn('branch_id', $branchIds)
            ->with([
                'branch:id,name',
                'menuItem:id,name,branch_id',
                'ingredients.ingredient:id,name,unit',
            ])
            ->orderBy('branch_id')
            ->orderBy('menu_item_id')
            ->take(self::SUPPLY_RECIPE_CONTEXT_LIMIT)
            ->get()
            ->map(fn (Recipe $recipe): array => [
                'id' => (int) $recipe->id,
                'branch_id' => (int) $recipe->branch_id,
                'branch_name' => $recipe->branch?->name,
                'menu_item_id' => (int) $recipe->menu_item_id,
                'menu_item_name' => $recipe->menuItem?->name,
                'yield_quantity' => round((float) $recipe->yield_quantity, 3),
                'notes' => $this->trimContextText($recipe->notes, 140),
                'ingredients' => $recipe->ingredients
                    ->map(fn ($line): array => [
                        'ingredient_id' => (int) $line->ingredient_id,
                        'ingredient_name' => $line->ingredient?->name,
                        'quantity' => round((float) $line->quantity, 3),
                        'unit' => $line->unit,
                        'conversion_factor' => round((float) $line->conversion_factor, 6),
                        'waste_factor' => round((float) $line->waste_factor, 4),
                    ])
                    ->values()
                    ->all(),
            ])
            ->values()
            ->all();

        $configuredRecipes = Recipe::query()
            ->whereIn('branch_id', $branchIds)
            ->count();

        $totalMenuItems = MenuItem::query()
            ->whereIn('branch_id', $branchIds)
            ->count();

        $menuRecipeCoverage = $totalMenuItems > 0
            ? round(($configuredRecipes / $totalMenuItems) * 100, 1)
            : 0.0;

        $transactionsPeriodQuery = StockTransaction::query()
            ->whereIn('branch_id', $branchIds)
            ->whereBetween('created_at', [$periodStart, $periodEnd]);

        $movementSummary = (clone $transactionsPeriodQuery)
            ->selectRaw('COUNT(*) as total_transactions')
            ->selectRaw('SUM(CASE WHEN quantity_change > 0 THEN quantity_change * COALESCE(unit_cost, 0) ELSE 0 END) as inbound_value')
            ->selectRaw('SUM(CASE WHEN quantity_change < 0 THEN ABS(quantity_change) * COALESCE(unit_cost, 0) ELSE 0 END) as outbound_value')
            ->first();

        $periodTransactions = (int) ($movementSummary?->total_transactions ?? 0);
        $periodInboundValue = round((float) ($movementSummary?->inbound_value ?? 0), 2);
        $periodOutboundValue = round((float) ($movementSummary?->outbound_value ?? 0), 2);

        $movementTypeBreakdown = (clone $transactionsPeriodQuery)
            ->selectRaw('type, COUNT(*) as transactions_count')
            ->selectRaw('SUM(ABS(quantity_change)) as total_quantity')
            ->selectRaw('SUM(ABS(quantity_change) * COALESCE(unit_cost, 0)) as total_value')
            ->groupBy('type')
            ->orderByDesc('transactions_count')
            ->get()
            ->map(function ($row) use ($periodTransactions): array {
                $type = $row->type instanceof StockTransactionType
                    ? $row->type
                    : StockTransactionType::tryFrom((string) $row->type);
                $transactionsCount = (int) $row->transactions_count;

                return [
                    'type' => $type?->value ?? (string) $row->type,
                    'label' => $type?->label() ?? str((string) $row->type)->headline()->toString(),
                    'transactions_count' => $transactionsCount,
                    'share_percent' => $this->percentage($transactionsCount, $periodTransactions),
                    'total_quantity' => round((float) ($row->total_quantity ?? 0), 3),
                    'total_value' => round((float) ($row->total_value ?? 0), 2),
                ];
            })
            ->values()
            ->all();

        $topUsageIngredients = StockTransaction::query()
            ->join('ingredients', 'ingredients.id', '=', 'stock_transactions.ingredient_id')
            ->join('branches', 'branches.id', '=', 'stock_transactions.branch_id')
            ->whereIn('stock_transactions.branch_id', $branchIds)
            ->whereBetween('stock_transactions.created_at', [$periodStart, $periodEnd])
            ->where('stock_transactions.type', StockTransactionType::OrderDeduction->value)
            ->groupBy(
                'stock_transactions.ingredient_id',
                'ingredients.name',
                'ingredients.unit',
                'branches.name',
            )
            ->selectRaw('branches.name as branch_name')
            ->selectRaw('ingredients.name as ingredient_name')
            ->selectRaw('ingredients.unit as unit')
            ->selectRaw('SUM(ABS(stock_transactions.quantity_change)) as total_quantity')
            ->selectRaw('SUM(ABS(stock_transactions.quantity_change) * COALESCE(stock_transactions.unit_cost, 0)) as total_cost')
            ->orderByDesc('total_cost')
            ->limit(6)
            ->get()
            ->map(fn ($row): array => [
                'branch_name' => (string) $row->branch_name,
                'ingredient_name' => (string) $row->ingredient_name,
                'unit' => (string) $row->unit,
                'total_quantity' => round((float) $row->total_quantity, 3),
                'total_cost' => round((float) $row->total_cost, 2),
            ])
            ->values()
            ->all();

        $periodUsageCost = round((float) StockTransaction::query()
            ->whereIn('branch_id', $branchIds)
            ->whereBetween('created_at', [$periodStart, $periodEnd])
            ->where('type', StockTransactionType::OrderDeduction->value)
            ->selectRaw('SUM(ABS(quantity_change) * COALESCE(unit_cost, 0)) as total_cost')
            ->value('total_cost'), 2);

        $latestTransactions = StockTransaction::query()
            ->whereIn('branch_id', $branchIds)
            ->whereBetween('created_at', [$periodStart, $periodEnd])
            ->with([
                'branch:id,name',
                'ingredient:id,name,unit',
                'creator:id,name',
                'reference' => function (MorphTo $morphTo): void {
                    $morphTo->morphWith([
                        Order::class => [],
                    ]);
                },
            ])
            ->latest('created_at')
            ->take(6)
            ->get()
            ->map(function (StockTransaction $transaction): array {
                $type = $transaction->type instanceof StockTransactionType
                    ? $transaction->type
                    : StockTransactionType::tryFrom((string) $transaction->type);

                return [
                    'branch_name' => $transaction->branch?->name,
                    'ingredient_name' => $transaction->ingredient?->name,
                    'type' => $type?->value ?? (string) $transaction->type,
                    'type_label' => $type?->label() ?? str((string) $transaction->type)->headline()->toString(),
                    'quantity_change' => round((float) $transaction->quantity_change, 3),
                    'quantity_after' => round((float) $transaction->quantity_after, 3),
                    'unit_cost' => $transaction->unit_cost !== null ? round((float) $transaction->unit_cost, 2) : null,
                    'reference_label' => $transaction->reference instanceof Order
                        ? $transaction->reference->order_number
                        : null,
                    'created_by' => $transaction->creator?->name,
                    'created_at' => $transaction->created_at?->toIso8601String(),
                ];
            })
            ->values()
            ->all();

        return [
            'available' => true,
            'summary' => [
                'stock_value' => $stockValue,
                'total_ingredients' => $ingredients->count(),
                'active_ingredients' => $ingredients->where('is_active', true)->count(),
                'low_stock_count' => $lowStockItems->count(),
                'active_suppliers' => Supplier::query()
                    ->whereIn('branch_id', $branchIds)
                    ->where('is_active', true)
                    ->count(),
                'configured_recipes' => $configuredRecipes,
                'total_menu_items' => $totalMenuItems,
                'menu_recipe_coverage' => $menuRecipeCoverage,
                'period_transactions' => $periodTransactions,
                'period_inbound_value' => $periodInboundValue,
                'period_outbound_value' => $periodOutboundValue,
                'period_usage_cost' => $periodUsageCost,
                'estimated_restock_value' => round((float) $lowStockItems->sum('estimated_restock_value'), 2),
            ],
            'supplier_catalog' => $suppliers
                ->take(self::SUPPLY_SUPPLIER_CONTEXT_LIMIT)
                ->map(fn (Supplier $supplier): array => [
                    'id' => (int) $supplier->id,
                    'branch_id' => (int) $supplier->branch_id,
                    'branch_name' => $supplier->branch?->name,
                    'name' => $supplier->name,
                    'contact_person' => $supplier->contact_person,
                    'phone' => $supplier->phone,
                    'email' => $supplier->email,
                    'payment_terms' => $supplier->payment_terms,
                    'is_active' => (bool) $supplier->is_active,
                ])
                ->values()
                ->all(),
            'supplier_catalog_limit' => self::SUPPLY_SUPPLIER_CONTEXT_LIMIT,
            'supplier_catalog_truncated' => $suppliers->count() > self::SUPPLY_SUPPLIER_CONTEXT_LIMIT,
            'ingredient_catalog' => $ingredients
                ->take(self::SUPPLY_INGREDIENT_CONTEXT_LIMIT)
                ->map(fn (Ingredient $ingredient): array => [
                    'id' => (int) $ingredient->id,
                    'branch_id' => (int) $ingredient->branch_id,
                    'branch_name' => $ingredient->branch?->name,
                    'supplier_id' => $ingredient->supplier_id !== null ? (int) $ingredient->supplier_id : null,
                    'supplier_name' => $ingredient->supplier?->name,
                    'name' => $ingredient->name,
                    'unit' => $ingredient->unit,
                    'unit_cost' => round((float) $ingredient->unit_cost, 2),
                    'stock_quantity' => round((float) $ingredient->stock_quantity, 3),
                    'min_stock_level' => round((float) $ingredient->min_stock_level, 3),
                    'reorder_quantity' => round((float) $ingredient->reorder_quantity, 3),
                    'is_active' => (bool) $ingredient->is_active,
                    'is_low_stock' => (bool) $ingredient->is_active
                        && round((float) $ingredient->stock_quantity, 3) <= round((float) $ingredient->min_stock_level, 3),
                ])
                ->values()
                ->all(),
            'ingredient_catalog_limit' => self::SUPPLY_INGREDIENT_CONTEXT_LIMIT,
            'ingredient_catalog_truncated' => $ingredients->count() > self::SUPPLY_INGREDIENT_CONTEXT_LIMIT,
            'recipe_catalog' => $recipeCatalog,
            'recipe_catalog_limit' => self::SUPPLY_RECIPE_CONTEXT_LIMIT,
            'recipe_catalog_truncated' => $configuredRecipes > self::SUPPLY_RECIPE_CONTEXT_LIMIT,
            'low_stock_items' => $lowStockItems->all(),
            'supplier_overview' => $supplierOverview,
            'movement_type_breakdown' => $movementTypeBreakdown,
            'top_usage_ingredients' => $topUsageIngredients,
            'latest_transactions' => $latestTransactions,
        ];
    }

    private function channelLabel(?string $channel): string
    {
        return match ($channel) {
            'qr' => 'QR Menu',
            'cashier' => 'Cashier',
            default => str((string) $channel)->headline()->toString(),
        };
    }

    private function orderSourceLabel(?string $orderSource, ?string $channel = null): string
    {
        $resolvedValue = $orderSource ?: $this->fallbackOrderSource($channel);
        $enum = OrderSource::tryFrom($resolvedValue);

        return $enum?->label() ?? str((string) $resolvedValue)->headline()->toString();
    }

    private function fallbackOrderSource(?string $channel): string
    {
        return match ($channel) {
            'qr' => OrderSource::QrMenu->value,
            'cashier' => OrderSource::Manual->value,
            default => filled($channel) ? (string) $channel : OrderSource::Manual->value,
        };
    }

    private function paymentMethodLabel(?string $method): string
    {
        return match ($method) {
            'cash' => 'Cash',
            'manual_transfer' => 'Manual Transfer',
            'qris' => 'QRIS',
            'card' => 'Card',
            'ewallet' => 'E-Wallet',
            default => str((string) $method)->headline()->toString(),
        };
    }

    private function statusLabel(?string $status): string
    {
        $enum = filled($status) ? OrderStatus::tryFrom((string) $status) : null;

        return $enum?->label() ?? str((string) $status)->headline()->toString();
    }

    private function resolvedOrderSourceExpression(): string
    {
        $fallback = sprintf(
            "CASE
                WHEN channel = 'qr' THEN '%s'
                WHEN channel = 'cashier' THEN '%s'
                ELSE COALESCE(channel, '%s')
            END",
            OrderSource::QrMenu->value,
            OrderSource::Manual->value,
            OrderSource::Manual->value,
        );

        if (! Schema::hasColumn('orders', 'order_source')) {
            return $fallback;
        }

        return sprintf('COALESCE(order_source, %s)', $fallback);
    }

    private function taxLabel(?TaxServiceChargeConfiguration $configuration, ?string $currencyCode): string
    {
        if ($configuration === null) {
            return 'Not configured';
        }

        if (! $configuration->is_tax_active) {
            return 'Tax inactive';
        }

        return $configuration->tax_type === 'percent'
            ? sprintf(
                'Tax %s%%',
                rtrim(rtrim(number_format((float) $configuration->tax_rate, 2, '.', ''), '0'), '.'),
            )
            : 'Nominal tax '.CurrencyFormatter::format($configuration->tax_rate, $currencyCode);
    }

    private function serviceLabel(?TaxServiceChargeConfiguration $configuration, ?string $currencyCode): string
    {
        if ($configuration === null) {
            return 'Not configured';
        }

        if (! $configuration->is_service_charge_active) {
            return 'Service charge inactive';
        }

        return $configuration->service_charge_type === 'percent'
            ? sprintf(
                'Service %s%%',
                rtrim(rtrim(number_format((float) $configuration->service_charge_rate, 2, '.', ''), '0'), '.'),
            )
            : 'Nominal service charge '.CurrencyFormatter::format($configuration->service_charge_rate, $currencyCode);
    }

    private function trimContextText(?string $value, int $limit): ?string
    {
        if (! filled($value)) {
            return null;
        }

        return str((string) $value)
            ->squish()
            ->limit($limit, '...')
            ->toString();
    }

    private function percentage(float|int $value, float|int $total): float
    {
        if ($total <= 0) {
            return 0.0;
        }

        return round(($value / $total) * 100, 1);
    }
}
