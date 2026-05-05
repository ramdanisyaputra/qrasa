<?php

namespace App\Http\Controllers\Orders;

use App\Enums\OrderStatus;
use App\Events\OperationsUpdated;
use App\Events\OrderStatusUpdated;
use App\Events\QrOrderUpdated;
use App\Http\Controllers\Controller;
use App\Http\Requests\Orders\UpdateOrderStatusRequest;
use App\Models\Branch;
use App\Models\Order;
use App\Models\OrderStatusLog;
use App\Support\PreferredBranchResolver;
use Illuminate\Database\Eloquent\Collection;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use Inertia\Response;

class OrderController extends Controller
{
    /**
     * Get branches accessible by the current user.
     */
    private function getAccessibleBranches(): Collection
    {
        $user = Auth::user();

        if ($user === null) {
            return new Collection;
        }

        return $user
            ->accessibleBranchesQuery()
            ->orderBy('name')
            ->get(['id', 'name', 'slug']);
    }

    /**
     * Display a listing of orders for the active tenant.
     */
    public function index(Request $request, PreferredBranchResolver $preferredBranchResolver): Response
    {
        $branches = $this->getAccessibleBranches();
        $showAllBranches = $preferredBranchResolver->wantsAllBranches($request);
        $selectedBranchId = $preferredBranchResolver->resolve($request, $branches, allowAll: true);

        $selectedStatus = $request->string('status')->toString();

        if (! in_array($selectedStatus, OrderStatus::values(), true)) {
            $selectedStatus = null;
        }

        $branchIds = $branches->pluck('id')->toArray();

        $canUpdateOrders = $selectedBranchId !== null
            ? ($request->user()?->hasBranchPermission($selectedBranchId, 'manage-orders') ?? false)
            : ($request->user()?->hasAnyBranchPermissionIn($branchIds, 'manage-orders') ?? false);

        $ordersQuery = Order::query()
            ->whereIn('branch_id', $branchIds)
            ->when($selectedBranchId !== null, fn ($query) => $query->where('branch_id', $selectedBranchId))
            ->when($selectedStatus !== null, fn ($query) => $query->where('status', $selectedStatus))
            ->with([
                'branch:id,name',
                'diningTable:id,code',
                'items:id,order_id,item_name,quantity,notes,line_subtotal',
            ])
            ->latest('id');

        $orders = $ordersQuery
            ->take(80)
            ->get()
            ->map(function (Order $order): array {
                $status = OrderStatus::tryFrom($order->status);

                return [
                    'id' => $order->id,
                    'order_number' => $order->order_number,
                    'branch_name' => $order->branch?->name,
                    'table_code' => $order->diningTable?->code,
                    'channel' => $order->channel,
                    'customer_name' => $order->customer_name,
                    'customer_phone' => $order->customer_phone,
                    'status' => $order->status,
                    'status_label' => $status?->label() ?? str($order->status)->headline()->toString(),
                    'subtotal' => (float) $order->subtotal,
                    'total_amount' => (float) $order->total_amount,
                    'placed_at' => $order->placed_at?->toIso8601String(),
                    'updated_at' => $order->updated_at?->toIso8601String(),
                    'notes' => $order->notes,
                    'items_count' => $order->items->count(),
                    'items_quantity' => (int) $order->items->sum('quantity'),
                    'items_preview' => $order->items
                        ->take(3)
                        ->map(fn ($item) => sprintf('%s x%d', $item->item_name, $item->quantity))
                        ->values(),
                    'items_detail' => $order->items
                        ->map(fn ($item) => [
                            'item_name' => $item->item_name,
                            'quantity' => (int) $item->quantity,
                            'line_subtotal' => (float) $item->line_subtotal,
                            'notes' => $item->notes,
                        ])
                        ->values(),
                ];
            })
            ->values();

        $metricsQuery = Order::query()
            ->whereIn('branch_id', $branchIds)
            ->when($selectedBranchId !== null, fn ($query) => $query->where('branch_id', $selectedBranchId));

        $today = now()->toDateString();
        $activeStatusValues = collect(OrderStatus::active())
            ->map(fn (OrderStatus $status) => $status->value)
            ->all();

        return Inertia::render('orders/index', [
            'branches' => $branches
                ->map(fn (Branch $branch) => [
                    'id' => $branch->id,
                    'name' => $branch->name,
                    'slug' => $branch->slug,
                ])
                ->values(),
            'orders' => $orders,
            'filters' => [
                'branch_id' => $selectedBranchId,
                'show_all_branches' => $showAllBranches,
                'status' => $selectedStatus,
            ],
            'statusOptions' => collect(OrderStatus::cases())
                ->map(fn (OrderStatus $status) => [
                    'value' => $status->value,
                    'label' => $status->label(),
                ])
                ->values(),
            'metrics' => [
                'today_total' => (clone $metricsQuery)
                    ->whereDate('created_at', $today)
                    ->count(),
                'active_total' => (clone $metricsQuery)
                    ->whereIn('status', $activeStatusValues)
                    ->count(),
                'completed_today' => (clone $metricsQuery)
                    ->where('status', OrderStatus::Completed->value)
                    ->whereDate('created_at', $today)
                    ->count(),
                'revenue_today' => round((float) (clone $metricsQuery)
                    ->where('status', OrderStatus::Completed->value)
                    ->whereDate('created_at', $today)
                    ->sum('total_amount'), 2),
            ],
            'canUpdateOrders' => $canUpdateOrders,
        ]);
    }

    /**
     * Update order status based on the operational workflow.
     */
    public function updateStatus(
        UpdateOrderStatusRequest $request,
        Order $order,
    ): RedirectResponse {
        $branches = $this->getAccessibleBranches();

        abort_unless($branches->contains('id', $order->branch_id), 403);
        abort_unless($request->user()?->hasBranchPermission((int) $order->branch_id, 'manage-orders'), 403);

        $currentStatus = OrderStatus::tryFrom($order->status);
        $nextStatus = OrderStatus::from($request->validated('status'));

        if ($currentStatus === null) {
            throw ValidationException::withMessages([
                'status' => 'The current order status is not valid.',
            ]);
        }

        if ($currentStatus === $nextStatus) {
            return back();
        }

        if ($currentStatus === OrderStatus::Preparing && $nextStatus === OrderStatus::Ready) {
            throw ValidationException::withMessages([
                'status' => 'Ready-to-serve status can only be set from the Kitchen Board.',
            ]);
        }

        if (! $currentStatus->canTransitionTo($nextStatus)) {
            throw ValidationException::withMessages([
                'status' => 'This status transition is not valid for the current order flow.',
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

        $order->refresh();
        event(new OrderStatusUpdated(
            order: $order,
            previousStatus: $currentStatus,
            newStatus: $nextStatus,
            changedByUserId: $request->user()?->id,
        ));

        broadcast(new OperationsUpdated(
            branchId: (int) $order->branch_id,
            reason: 'order.status.updated',
            orderId: (int) $order->id,
        ));

        if ($order->channel === 'qr') {
            $order->loadMissing('diningTable:id,qr_token');

            if (filled($order->diningTable?->qr_token) && filled($order->public_token)) {
                broadcast(new QrOrderUpdated(
                    orderPublicToken: (string) $order->public_token,
                    tableToken: (string) $order->diningTable?->qr_token,
                    reason: 'order.status.updated',
                ));
            }
        }

        Inertia::flash('toast', ['type' => 'success', 'message' => __('Order status updated.')]);

        return back();
    }
}
