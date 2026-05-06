<?php

namespace App\Http\Controllers\Kitchen;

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

class KitchenBoardController extends Controller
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
     * Display kitchen board with orders grouped by status.
     */
    public function index(Request $request, PreferredBranchResolver $preferredBranchResolver): Response
    {
        $branches = $this->getAccessibleBranches();
        $showAllBranches = $preferredBranchResolver->wantsAllBranches($request);
        $selectedBranchId = $preferredBranchResolver->resolve($request, $branches, allowAll: true);

        $branchIds = $branches->pluck('id')->toArray();
        $canUpdateOrders = $selectedBranchId !== null
            ? ($request->user()?->hasBranchPermission($selectedBranchId, 'manage-orders') ?? false)
            : ($request->user()?->hasAnyBranchPermissionIn($branchIds, 'manage-orders') ?? false);

        // Surface QR orders immediately. New orders still need staff confirmation,
        // but hiding them from the kitchen board makes the handoff look broken.
        $incomingStatusValues = [
            OrderStatus::New->value,
            OrderStatus::Confirmed->value,
        ];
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

        // Get incoming orders that either need confirmation or are ready to enter prep.
        $incomingOrders = Order::query()
            ->whereIn('branch_id', $branches->pluck('id'))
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
            ->whereIn('branch_id', $branches->pluck('id'))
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
            ->whereIn('branch_id', $branches->pluck('id'))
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
                    'slug' => $branch->slug,
                ])
                ->values(),
            'filters' => [
                'branch_id' => $selectedBranchId,
                'show_all_branches' => $showAllBranches,
            ],
            'sections' => [
                'incoming' => [
                    'label' => __('ui.kitchen_section.needs_confirmation'),
                    'color' => 'bg-orange-50',
                    'border' => 'border-orange-200',
                    'orders' => $incomingOrders,
                ],
                'preparing' => [
                    'label' => __('ui.kitchen_section.preparing'),
                    'color' => 'bg-blue-50',
                    'border' => 'border-blue-200',
                    'orders' => $preparingOrders,
                ],
                'ready' => [
                    'label' => __('ui.kitchen_section.ready'),
                    'color' => 'bg-green-50',
                    'border' => 'border-green-200',
                    'orders' => $readyOrders,
                ],
            ],
            'metrics' => [
                'incoming_count' => count($incomingOrders),
                'needs_confirmation_count' => $incomingOrders
                    ->where('status', OrderStatus::New->value)
                    ->count(),
                'preparing_count' => count($preparingOrders),
                'ready_count' => count($readyOrders),
            ],
            'canUpdateOrders' => $canUpdateOrders,
        ]);
    }

    /**
     * Update order status from kitchen board.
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
            reason: 'kitchen.status.updated',
            orderId: (int) $order->id,
        ));

        if ($order->channel === 'qr') {
            $order->loadMissing('diningTable:id,qr_token');

            if (filled($order->diningTable?->qr_token) && filled($order->public_token)) {
                broadcast(new QrOrderUpdated(
                    orderPublicToken: (string) $order->public_token,
                    tableToken: (string) $order->diningTable?->qr_token,
                    reason: 'kitchen.status.updated',
                ));
            }
        }

        Inertia::flash('toast', ['type' => 'success', 'message' => __('Order status updated.')]);

        return back();
    }
}
