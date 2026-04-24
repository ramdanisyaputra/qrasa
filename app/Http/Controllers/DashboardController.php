<?php

namespace App\Http\Controllers;

use App\Enums\OrderStatus;
use App\Models\Branch;
use App\Models\DiningTable;
use App\Models\Order;
use App\Models\Payment;
use Illuminate\Database\Eloquent\Collection;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class DashboardController extends Controller
{
    /**
     * Get branches accessible by the current user.
     */
    private function getAccessibleBranches(?int $userId): Collection
    {
        if ($userId === null) {
            return collect();
        }

        return Branch::query()
            ->where(function ($query) use ($userId) {
                $query->where('user_id', $userId)
                    ->orWhereHas('members', fn ($q) => $q->where('user_id', $userId));
            })
            ->orderBy('name')
            ->get(['id', 'name']);
    }

    /**
     * Display dashboard with live operational metrics.
     */
    public function index(Request $request): Response
    {
        $user = $request->user();
        abort_if($user === null, 401);

        $branches = $this->getAccessibleBranches($user->id);
        $branchIds = $branches->pluck('id')->map(fn ($id): int => (int) $id)->all();

        if ($branchIds === []) {
            return Inertia::render('dashboard', [
                'metrics' => [
                    'incoming_orders' => 0,
                    'incoming_delta_percent' => null,
                    'kitchen_queue' => 0,
                    'critical_ready_orders' => 0,
                    'active_tables' => 0,
                    'total_tables' => 0,
                    'gross_today' => 0.0,
                    'order_sla_percent' => null,
                    'sla_target_minutes' => 12,
                ],
                'liveOrders' => [],
                'statusProgress' => [],
            ]);
        }

        $today = now()->toDateString();
        $yesterday = now()->subDay()->toDateString();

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
            ->whereIn('branch_id', $branchIds)
            ->whereIn('status', $incomingStatusValues)
            ->count();

        $incomingToday = Order::query()
            ->whereIn('branch_id', $branchIds)
            ->whereIn('status', $incomingStatusValues)
            ->whereDate('created_at', $today)
            ->count();

        $incomingYesterday = Order::query()
            ->whereIn('branch_id', $branchIds)
            ->whereIn('status', $incomingStatusValues)
            ->whereDate('created_at', $yesterday)
            ->count();

        $incomingDeltaPercent = $incomingYesterday > 0
            ? round((($incomingToday - $incomingYesterday) / $incomingYesterday) * 100, 1)
            : null;

        $kitchenQueue = Order::query()
            ->whereIn('branch_id', $branchIds)
            ->whereIn('status', $queueStatusValues)
            ->count();

        $criticalReadyOrders = Order::query()
            ->whereIn('branch_id', $branchIds)
            ->where('status', OrderStatus::Ready->value)
            ->count();

        $totalTables = DiningTable::query()
            ->whereIn('branch_id', $branchIds)
            ->where('status', '!=', 'maintenance')
            ->count();

        $activeTables = DiningTable::query()
            ->whereIn('branch_id', $branchIds)
            ->where('status', 'occupied')
            ->count();

        $grossToday = (float) Payment::query()
            ->where('status', 'paid')
            ->whereHas('order', fn ($query) => $query->whereIn('branch_id', $branchIds))
            ->where(function ($query) use ($today) {
                $query->whereDate('paid_at', $today)
                    ->orWhere(fn ($subQuery) => $subQuery
                        ->whereNull('paid_at')
                        ->whereDate('created_at', $today));
            })
            ->sum('amount');

        $completedTodayOrders = Order::query()
            ->whereIn('branch_id', $branchIds)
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
            ->whereIn('branch_id', $branchIds)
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
            ->whereIn('branch_id', $branchIds)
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

        return Inertia::render('dashboard', [
            'metrics' => [
                'incoming_orders' => $incomingOrders,
                'incoming_delta_percent' => $incomingDeltaPercent,
                'kitchen_queue' => $kitchenQueue,
                'critical_ready_orders' => $criticalReadyOrders,
                'active_tables' => $activeTables,
                'total_tables' => $totalTables,
                'gross_today' => round($grossToday, 2),
                'order_sla_percent' => $orderSlaPercent,
                'sla_target_minutes' => 12,
            ],
            'liveOrders' => $liveOrders,
            'statusProgress' => $statusProgress,
        ]);
    }
}
