<?php

namespace App\Http\Controllers\Kitchen;

use App\Enums\OrderStatus;
use App\Http\Controllers\Controller;
use App\Http\Requests\Orders\UpdateOrderStatusRequest;
use App\Models\Branch;
use App\Models\Order;
use App\Models\OrderStatusLog;
use App\Models\Team;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use Inertia\Response;

class KitchenBoardController extends Controller
{
    /**
     * Display kitchen board with orders grouped by status.
     */
    public function index(Request $request, Team $current_team): Response
    {
        $selectedBranchId = $request->integer('branch_id');

        $branches = Branch::query()
            ->where('team_id', $current_team->id)
            ->orderBy('name')
            ->get(['id', 'name']);

        if (! $branches->contains(fn (Branch $branch) => $branch->id === $selectedBranchId)) {
            $selectedBranchId = null;
        }

        // Map statuses to kitchen board sections
        $incomingStatusValues = [OrderStatus::New->value, OrderStatus::Confirmed->value];
        $preparingStatusValues = [OrderStatus::Preparing->value];
        $readyStatusValues = [OrderStatus::Ready->value];

        $formatOrder = function (Order $order): array {
            $status = OrderStatus::tryFrom($order->status);

            return [
                'id' => $order->id,
                'order_number' => $order->order_number,
                'branch_name' => $order->branch?->name,
                'table_code' => $order->diningTable?->code,
                'channel' => $order->channel,
                'customer_name' => $order->customer_name,
                'status' => $order->status,
                'status_label' => $status?->label() ?? str($order->status)->headline()->toString(),
                'placed_at' => $order->placed_at?->toIso8601String(),
                'updated_at' => $order->updated_at?->toIso8601String(),
                'notes' => $order->notes,
                'items_detail' => $order->items
                    ->map(fn ($item) => [
                        'item_name' => $item->item_name,
                        'quantity' => (int) $item->quantity,
                        'notes' => $item->notes,
                    ])
                    ->values(),
            ];
        };

        // Get incoming orders (New, Confirmed) - ordered by time
        $incomingOrders = Order::query()
            ->where('team_id', $current_team->id)
            ->when($selectedBranchId !== null, fn ($query) => $query->where('branch_id', $selectedBranchId))
            ->whereIn('status', $incomingStatusValues)
            ->with([
                'branch:id,name',
                'diningTable:id,code',
                'items:id,order_id,item_name,quantity,notes',
            ])
            ->orderBy('placed_at', 'asc')
            ->take(50)
            ->get()
            ->map($formatOrder)
            ->values();

        // Get preparing orders ordered by time started
        $preparingOrders = Order::query()
            ->where('team_id', $current_team->id)
            ->when($selectedBranchId !== null, fn ($query) => $query->where('branch_id', $selectedBranchId))
            ->whereIn('status', $preparingStatusValues)
            ->with([
                'branch:id,name',
                'diningTable:id,code',
                'items:id,order_id,item_name,quantity,notes',
            ])
            ->orderBy('updated_at', 'asc')
            ->take(50)
            ->get()
            ->map($formatOrder)
            ->values();

        // Get ready orders ordered by time
        $readyOrders = Order::query()
            ->where('team_id', $current_team->id)
            ->when($selectedBranchId !== null, fn ($query) => $query->where('branch_id', $selectedBranchId))
            ->whereIn('status', $readyStatusValues)
            ->with([
                'branch:id,name',
                'diningTable:id,code',
                'items:id,order_id,item_name,quantity,notes',
            ])
            ->orderBy('updated_at', 'asc')
            ->take(50)
            ->get()
            ->map($formatOrder)
            ->values();

        return Inertia::render('kitchen/index', [
            'branches' => $branches
                ->map(fn (Branch $branch) => [
                    'id' => $branch->id,
                    'name' => $branch->name,
                ])
                ->values(),
            'filters' => [
                'branch_id' => $selectedBranchId,
            ],
            'sections' => [
                'incoming' => [
                    'label' => 'Pesanan Masuk',
                    'color' => 'bg-orange-50',
                    'border' => 'border-orange-200',
                    'orders' => $incomingOrders,
                ],
                'preparing' => [
                    'label' => 'Sedang Disiapkan',
                    'color' => 'bg-blue-50',
                    'border' => 'border-blue-200',
                    'orders' => $preparingOrders,
                ],
                'ready' => [
                    'label' => 'Siap Diantar',
                    'color' => 'bg-green-50',
                    'border' => 'border-green-200',
                    'orders' => $readyOrders,
                ],
            ],
            'metrics' => [
                'incoming_count' => count($incomingOrders),
                'preparing_count' => count($preparingOrders),
                'ready_count' => count($readyOrders),
            ],
            'canUpdateOrders' => $request->user()?->belongsToTeam($current_team) ?? false,
        ]);
    }

    /**
     * Update order status from kitchen board.
     */
    public function updateStatus(
        UpdateOrderStatusRequest $request,
        Team $current_team,
        Order $order,
    ): RedirectResponse {
        abort_unless($order->team_id === $current_team->id, 404);

        $currentStatus = OrderStatus::tryFrom($order->status);
        $nextStatus = OrderStatus::from($request->validated('status'));

        if ($currentStatus === null) {
            throw ValidationException::withMessages([
                'status' => 'Status order saat ini tidak valid.',
            ]);
        }

        if ($currentStatus === $nextStatus) {
            return back();
        }

        if (! $currentStatus->canTransitionTo($nextStatus)) {
            throw ValidationException::withMessages([
                'status' => 'Transisi status tidak valid untuk alur order saat ini.',
            ]);
        }

        DB::transaction(function () use ($request, $order, $currentStatus, $nextStatus): void {
            $order->update([
                'status' => $nextStatus->value,
            ]);

            OrderStatusLog::query()->create([
                'order_id' => $order->id,
                'from_status' => $currentStatus->value,
                'to_status' => $nextStatus->value,
                'changed_by_user_id' => $request->user()?->id,
                'changed_at' => now(),
            ]);

            if ($order->diningTable === null) {
                return;
            }

            if (in_array($nextStatus, [OrderStatus::Completed, OrderStatus::Cancelled], true)) {
                $order->diningTable->update(['status' => 'available']);

                return;
            }

            if (in_array($nextStatus, OrderStatus::active(), true)) {
                $order->diningTable->update(['status' => 'occupied']);
            }
        });

        Inertia::flash('toast', ['type' => 'success', 'message' => __('Order status updated.')]);

        return back();
    }
}
