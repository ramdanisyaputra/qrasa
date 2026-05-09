<?php

namespace App\Http\Controllers;

use App\Enums\OrderStatus;
use App\Models\Branch;
use App\Models\DiningTable;
use App\Models\Order;
use App\Models\Payment;
use App\Models\User;
use App\Services\OwnerAssistantChatHistory;
use App\Support\CurrencyOptions;
use App\Support\PreferredBranchResolver;
use Illuminate\Database\Eloquent\Collection;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Inertia\Inertia;
use Inertia\Response;

class DashboardController extends Controller
{
    /**
     * Get branches accessible by the current user.
     */
    private function getAccessibleBranches(?User $user): Collection
    {
        if ($user === null) {
            return new Collection;
        }

        return $user
            ->accessibleBranchesQuery()
            ->orderBy('name')
            ->get(['id', 'name', 'slug', 'currency_code']);
    }

    /**
     * Display dashboard with live operational metrics.
     */
    public function index(
        Request $request,
        PreferredBranchResolver $preferredBranchResolver,
        OwnerAssistantChatHistory $chatHistory,
    ): Response {
        $user = $request->user();
        abort_if($user === null, 401);

        $branches = $this->getAccessibleBranches($user);
        $branchIds = $branches->pluck('id')->map(fn ($id): int => (int) $id)->values()->all();

        if ($branchIds === []) {
            return Inertia::render('dashboard', $this->emptyPayload($branches));
        }

        $showAllBranches = $preferredBranchResolver->wantsAllBranches($request);
        $selectedBranchId = $preferredBranchResolver->resolve($request, $branches, allowAll: true);
        $scopedBranchIds = $selectedBranchId !== null ? [$selectedBranchId] : $branchIds;
        $scopedBranches = $branches
            ->filter(fn (Branch $branch): bool => in_array((int) $branch->id, $scopedBranchIds, true))
            ->values();
        $isMixedCurrencyScope = $scopedBranches
            ->pluck('currency_code')
            ->map(fn ($currencyCode): string => CurrencyOptions::normalize(is_string($currencyCode) ? $currencyCode : null))
            ->unique()
            ->count() > 1;
        /** @var Branch|null $selectedBranch */
        $selectedBranch = $selectedBranchId !== null
            ? $branches->firstWhere('id', $selectedBranchId)
            : null;

        $today = now()->toDateString();
        $yesterday = now()->subDay()->toDateString();
        $trendStart = now()->subDays(6)->startOfDay();
        $trendEnd = now()->endOfDay();

        $incomingStatusValues = [
            OrderStatus::New->value,
            OrderStatus::Confirmed->value,
        ];
        $queueStatusValues = [
            OrderStatus::Preparing->value,
            OrderStatus::Ready->value,
        ];
        $activeStatusValues = collect(OrderStatus::active())
            ->map(fn (OrderStatus $status) => $status->value)
            ->all();

        $incomingOrders = Order::query()
            ->whereIn('branch_id', $scopedBranchIds)
            ->whereIn('status', $incomingStatusValues)
            ->count();

        $incomingToday = Order::query()
            ->whereIn('branch_id', $scopedBranchIds)
            ->whereIn('status', $incomingStatusValues)
            ->whereDate('created_at', $today)
            ->count();

        $incomingYesterday = Order::query()
            ->whereIn('branch_id', $scopedBranchIds)
            ->whereIn('status', $incomingStatusValues)
            ->whereDate('created_at', $yesterday)
            ->count();

        $incomingDeltaPercent = $incomingYesterday > 0
            ? round((($incomingToday - $incomingYesterday) / $incomingYesterday) * 100, 1)
            : null;

        $kitchenQueue = Order::query()
            ->whereIn('branch_id', $scopedBranchIds)
            ->whereIn('status', $queueStatusValues)
            ->count();

        $criticalReadyOrders = Order::query()
            ->whereIn('branch_id', $scopedBranchIds)
            ->where('status', OrderStatus::Ready->value)
            ->count();

        $totalTables = DiningTable::query()
            ->whereIn('branch_id', $scopedBranchIds)
            ->where('status', '!=', 'maintenance')
            ->count();

        $activeTables = DiningTable::query()
            ->whereIn('branch_id', $scopedBranchIds)
            ->where('status', 'occupied')
            ->count();

        $grossTodayByCurrency = $this->moneyBreakdown(Payment::query()
            ->join('orders', 'payments.order_id', '=', 'orders.id')
            ->join('branches', 'orders.branch_id', '=', 'branches.id')
            ->where('payments.status', 'paid')
            ->whereIn('orders.branch_id', $scopedBranchIds)
            ->where(function ($query) use ($today) {
                $query->whereDate('payments.paid_at', $today)
                    ->orWhere(fn ($subQuery) => $subQuery
                        ->whereNull('payments.paid_at')
                        ->whereDate('payments.created_at', $today));
            })
            ->selectRaw('branches.currency_code, SUM(payments.amount) as amount')
            ->groupBy('branches.currency_code')
            ->get());
        $grossToday = $this->safeMoneyTotal($grossTodayByCurrency, $isMixedCurrencyScope);

        $orderValueTodayByCurrency = $this->moneyBreakdown(Order::query()
            ->join('branches', 'orders.branch_id', '=', 'branches.id')
            ->whereIn('orders.branch_id', $scopedBranchIds)
            ->where('orders.status', '!=', OrderStatus::Cancelled->value)
            ->where(function ($query) use ($today) {
                $query->whereDate('orders.placed_at', $today)
                    ->orWhere(fn ($subQuery) => $subQuery
                        ->whereNull('orders.placed_at')
                        ->whereDate('orders.created_at', $today));
            })
            ->selectRaw('branches.currency_code, SUM(orders.total_amount) as amount')
            ->groupBy('branches.currency_code')
            ->get());
        $unpaidOrderValueTodayByCurrency = $this->moneyBreakdown(Order::query()
            ->join('branches', 'orders.branch_id', '=', 'branches.id')
            ->whereIn('orders.branch_id', $scopedBranchIds)
            ->where('orders.status', '!=', OrderStatus::Cancelled->value)
            ->whereNull('orders.paid_at')
            ->where(function ($query) use ($today) {
                $query->whereDate('orders.placed_at', $today)
                    ->orWhere(fn ($subQuery) => $subQuery
                        ->whereNull('orders.placed_at')
                        ->whereDate('orders.created_at', $today));
            })
            ->selectRaw('branches.currency_code, SUM(orders.total_amount) as amount')
            ->groupBy('branches.currency_code')
            ->get());
        $orderValueToday = $this->safeMoneyTotal($orderValueTodayByCurrency, $isMixedCurrencyScope);
        $unpaidOrderValueToday = $this->safeMoneyTotal($unpaidOrderValueTodayByCurrency, $isMixedCurrencyScope);

        $completedTodayOrders = Order::query()
            ->whereIn('branch_id', $scopedBranchIds)
            ->where('status', OrderStatus::Completed->value)
            ->whereDate('updated_at', $today)
            ->get(['placed_at', 'updated_at']);

        $completedTodayCount = $completedTodayOrders->count();
        $onTimeCompletedCount = $completedTodayOrders
            ->filter(fn (Order $order) => $order->placed_at !== null
                && $order->updated_at !== null
                && $order->placed_at->diffInMinutes($order->updated_at) <= 12)
            ->count();

        $orderSlaPercent = $completedTodayCount > 0
            ? round(($onTimeCompletedCount / $completedTodayCount) * 100, 1)
            : null;

        $liveOrders = Order::query()
            ->whereIn('branch_id', $scopedBranchIds)
            ->whereIn('status', $activeStatusValues)
            ->with([
                'branch:id,name',
                'diningTable:id,code',
                'items:id,order_id,item_name,quantity',
            ])
            ->orderByDesc('id')
            ->take(8)
            ->get()
            ->map(function (Order $order): array {
                $status = OrderStatus::tryFrom($order->status);

                $itemsSummary = $order->items
                    ->take(2)
                    ->map(fn ($item) => sprintf('%s x%d', $item->item_name, $item->quantity))
                    ->implode(', ');

                return [
                    'id' => $order->id,
                    'order_number' => $order->order_number,
                    'branch_name' => $order->branch?->name,
                    'table_code' => $order->diningTable?->code,
                    'channel' => $order->channel,
                    'status' => $order->status,
                    'status_label' => $status?->label() ?? str($order->status)->headline()->toString(),
                    'items_summary' => $itemsSummary !== '' ? $itemsSummary : '-',
                    'placed_at' => $order->placed_at?->toIso8601String(),
                ];
            })
            ->values();

        $statusBreakdown = Order::query()
            ->whereIn('branch_id', $scopedBranchIds)
            ->whereIn('status', $activeStatusValues)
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
                    'percentage' => $activeOrdersTotal > 0
                        ? (int) round(($count / $activeOrdersTotal) * 100)
                        : 0,
                ];
            })
            ->values();

        $trendRevenueRows = Payment::query()
            ->join('orders', 'payments.order_id', '=', 'orders.id')
            ->join('branches', 'orders.branch_id', '=', 'branches.id')
            ->selectRaw('DATE(COALESCE(payments.paid_at, payments.created_at)) as report_date, branches.currency_code, SUM(payments.amount) as amount')
            ->where('payments.status', 'paid')
            ->whereIn('orders.branch_id', $scopedBranchIds)
            ->whereBetween(DB::raw('COALESCE(payments.paid_at, payments.created_at)'), [$trendStart, $trendEnd])
            ->groupBy(DB::raw('DATE(COALESCE(payments.paid_at, payments.created_at))'), 'branches.currency_code')
            ->orderBy('report_date')
            ->get()
            ->groupBy('report_date');

        $trendOrderRows = Order::query()
            ->selectRaw('DATE(COALESCE(placed_at, created_at)) as report_date, COUNT(*) as orders_count')
            ->whereIn('branch_id', $scopedBranchIds)
            ->where('status', '!=', OrderStatus::Cancelled->value)
            ->whereBetween(DB::raw('COALESCE(placed_at, created_at)'), [$trendStart, $trendEnd])
            ->groupBy(DB::raw('DATE(COALESCE(placed_at, created_at))'))
            ->orderBy('report_date')
            ->get()
            ->keyBy('report_date');

        $overviewTrend = collect();
        $cursor = $trendStart->copy();

        while ($cursor->lte($trendEnd)) {
            $dateKey = $cursor->toDateString();
            $revenueBreakdown = $this->moneyBreakdown($trendRevenueRows->get($dateKey, collect()));
            $orderRow = $trendOrderRows->get($dateKey);

            $overviewTrend->push([
                'date' => $dateKey,
                'label' => $cursor->translatedFormat('d M'),
                'gross_revenue' => $this->safeMoneyTotal($revenueBreakdown, $isMixedCurrencyScope),
                'gross_revenue_by_currency' => $revenueBreakdown,
                'orders_count' => (int) ($orderRow->orders_count ?? 0),
            ]);

            $cursor = $cursor->addDay();
        }

        $hourlyStart = now()->subHours(11)->startOfHour();
        $hourlyEnd = now()->endOfHour();

        $hourlyOrderRows = Order::query()
            ->whereIn('branch_id', $scopedBranchIds)
            ->where('status', '!=', OrderStatus::Cancelled->value)
            ->whereBetween(DB::raw('COALESCE(placed_at, created_at)'), [$hourlyStart, $hourlyEnd])
            ->get(['placed_at', 'created_at'])
            ->groupBy(function (Order $order): string {
                return ($order->placed_at ?? $order->created_at ?? now())
                    ->copy()
                    ->startOfHour()
                    ->format('Y-m-d H:00:00');
            });

        $hourlyOrders = collect();
        $hourCursor = $hourlyStart->copy();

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

        $channelRevenueRows = Order::query()
            ->join('branches', 'orders.branch_id', '=', 'branches.id')
            ->selectRaw('orders.channel, branches.currency_code, SUM(orders.total_amount) as amount')
            ->whereIn('orders.branch_id', $scopedBranchIds)
            ->where('orders.status', '!=', OrderStatus::Cancelled->value)
            ->whereBetween(DB::raw('COALESCE(orders.placed_at, orders.created_at)'), [$trendStart, $trendEnd])
            ->groupBy('orders.channel', 'branches.currency_code')
            ->get()
            ->groupBy('channel');

        $channelBreakdown = Order::query()
            ->selectRaw('channel, COUNT(*) as orders_count')
            ->whereIn('branch_id', $scopedBranchIds)
            ->where('status', '!=', OrderStatus::Cancelled->value)
            ->whereBetween(DB::raw('COALESCE(placed_at, created_at)'), [$trendStart, $trendEnd])
            ->groupBy('channel')
            ->orderByDesc('orders_count')
            ->get()
            ->map(function ($row) use ($channelRevenueRows, $isMixedCurrencyScope): array {
                $revenueBreakdown = $this->moneyBreakdown($channelRevenueRows->get((string) $row->channel, collect()));

                return [
                    'channel' => (string) $row->channel,
                    'label' => $this->channelLabel((string) $row->channel),
                    'orders_count' => (int) $row->orders_count,
                    'gross_revenue' => $this->safeMoneyTotal($revenueBreakdown, $isMixedCurrencyScope),
                    'gross_revenue_by_currency' => $revenueBreakdown,
                ];
            })
            ->values();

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

        $branchPerformance = $branches
            ->filter(fn (Branch $branch): bool => in_array((int) $branch->id, $scopedBranchIds, true))
            ->map(function (Branch $branch) use ($branchOrderRows, $branchRevenueRows): array {
                return [
                    'branch_id' => (int) $branch->id,
                    'branch_name' => $branch->name,
                    'currency_code' => CurrencyOptions::normalize($branch->currency_code),
                    'orders_count' => (int) ($branchOrderRows[$branch->id] ?? 0),
                    'gross_revenue' => round((float) ($branchRevenueRows[$branch->id] ?? 0), 2),
                ];
            })
            ->when(
                $isMixedCurrencyScope,
                fn ($collection) => $collection->sortByDesc('orders_count'),
                fn ($collection) => $collection->sortByDesc('gross_revenue'),
            )
            ->values();

        return Inertia::render('dashboard', [
            'branches' => $branches
                ->map(fn (Branch $branch) => [
                    'id' => (int) $branch->id,
                    'name' => $branch->name,
                    'slug' => $branch->slug,
                    'currency_code' => CurrencyOptions::normalize($branch->currency_code),
                ])
                ->values(),
            'selectedBranch' => $selectedBranch === null ? null : [
                'id' => (int) $selectedBranch->id,
                'name' => $selectedBranch->name,
                'slug' => $selectedBranch->slug,
                'currency_code' => CurrencyOptions::normalize($selectedBranch->currency_code),
            ],
            'filters' => [
                'branch_id' => $selectedBranchId,
                'show_all_branches' => $showAllBranches,
            ],
            'metrics' => [
                'incoming_orders' => $incomingOrders,
                'incoming_delta_percent' => $incomingDeltaPercent,
                'kitchen_queue' => $kitchenQueue,
                'critical_ready_orders' => $criticalReadyOrders,
                'active_tables' => $activeTables,
                'total_tables' => $totalTables,
                'gross_today' => round($grossToday, 2),
                'gross_today_by_currency' => $grossTodayByCurrency,
                'order_value_today' => $orderValueToday,
                'order_value_today_by_currency' => $orderValueTodayByCurrency,
                'unpaid_order_value_today' => $unpaidOrderValueToday,
                'unpaid_order_value_today_by_currency' => $unpaidOrderValueTodayByCurrency,
                'is_mixed_currency_scope' => $isMixedCurrencyScope,
                'order_sla_percent' => $orderSlaPercent,
                'sla_target_minutes' => 12,
            ],
            'overviewTrend' => $overviewTrend,
            'hourlyOrders' => $hourlyOrders,
            'channelBreakdown' => $channelBreakdown,
            'branchPerformance' => $branchPerformance,
            'liveOrders' => $liveOrders,
            'statusProgress' => $statusProgress,
            'assistantHistory' => $chatHistory->latestForScope(
                user: $user,
                branchId: $selectedBranchId,
                includeAllBranches: $showAllBranches,
            ),
        ]);
    }

    /**
     * @return array<string, mixed>
     */
    private function emptyPayload(Collection $branches): array
    {
        return [
            'branches' => $branches
                ->map(fn (Branch $branch) => [
                    'id' => (int) $branch->id,
                    'name' => $branch->name,
                    'slug' => $branch->slug,
                    'currency_code' => CurrencyOptions::normalize($branch->currency_code),
                ])
                ->values(),
            'selectedBranch' => null,
            'filters' => [
                'branch_id' => null,
                'show_all_branches' => false,
            ],
            'metrics' => [
                'incoming_orders' => 0,
                'incoming_delta_percent' => null,
                'kitchen_queue' => 0,
                'critical_ready_orders' => 0,
                'active_tables' => 0,
                'total_tables' => 0,
                'gross_today' => 0.0,
                'gross_today_by_currency' => [],
                'order_value_today' => 0.0,
                'order_value_today_by_currency' => [],
                'unpaid_order_value_today' => 0.0,
                'unpaid_order_value_today_by_currency' => [],
                'is_mixed_currency_scope' => false,
                'order_sla_percent' => null,
                'sla_target_minutes' => 12,
            ],
            'overviewTrend' => [],
            'hourlyOrders' => [],
            'channelBreakdown' => [],
            'branchPerformance' => [],
            'liveOrders' => [],
            'statusProgress' => [],
            'assistantHistory' => [
                'conversation_id' => null,
                'messages' => [],
                'has_more' => false,
                'next_before_id' => null,
            ],
        ];
    }

    private function channelLabel(string $channel): string
    {
        return match ($channel) {
            'qr' => (string) __('ui.channel.qr'),
            'cashier' => (string) __('ui.channel.cashier'),
            default => str($channel)->headline()->toString(),
        };
    }

    /**
     * @param  iterable<int, object|array<string, mixed>>  $rows
     * @return array<int, array{currency_code:string, amount:float}>
     */
    private function moneyBreakdown(iterable $rows): array
    {
        return collect($rows)
            ->map(fn ($row): array => [
                'currency_code' => CurrencyOptions::normalize(data_get($row, 'currency_code')),
                'amount' => round((float) data_get($row, 'amount', 0), 2),
            ])
            ->filter(fn (array $row): bool => $row['amount'] !== 0.0)
            ->groupBy('currency_code')
            ->map(fn ($currencyRows, string $currencyCode): array => [
                'currency_code' => $currencyCode,
                'amount' => round((float) $currencyRows->sum('amount'), 2),
            ])
            ->sortKeys()
            ->values()
            ->all();
    }

    /**
     * @param  array<int, array{currency_code:string, amount:float}>  $breakdown
     */
    private function safeMoneyTotal(array $breakdown, bool $isMixedCurrencyScope): float
    {
        if ($isMixedCurrencyScope) {
            return 0.0;
        }

        return round((float) collect($breakdown)->sum('amount'), 2);
    }
}
