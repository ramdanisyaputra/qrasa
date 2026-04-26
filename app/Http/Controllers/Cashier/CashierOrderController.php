<?php

namespace App\Http\Controllers\Cashier;

use App\Enums\OrderSource;
use App\Enums\OrderStatus;
use App\Events\OperationsUpdated;
use App\Http\Controllers\Controller;
use App\Http\Requests\Cashier\StoreCashierOrderRequest;
use App\Models\Branch;
use App\Models\DiningTable;
use App\Models\MenuItem;
use App\Models\Order;
use App\Models\OrderItem;
use App\Models\OrderStatusLog;
use App\Services\TaxServiceChargeService;
use App\Support\PreferredBranchResolver;
use Illuminate\Database\Eloquent\Collection;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use Inertia\Response;

class CashierOrderController extends Controller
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
            ->get(['id', 'name']);
    }

    /**
     * Show cashier order creation page.
     */
    public function index(Request $request, PreferredBranchResolver $preferredBranchResolver): Response
    {
        $accessibleBranches = $this->getAccessibleBranches();
        $user = $request->user();

        $manageableBranches = $accessibleBranches
            ->filter(fn (Branch $branch) => $user?->hasBranchPermission((int) $branch->id, 'manage-orders'))
            ->values();

        abort_if($manageableBranches->isEmpty(), 403);

        $selectedBranchId = $preferredBranchResolver->resolve($request, $manageableBranches);

        $menuItems = MenuItem::query()
            ->where('branch_id', $selectedBranchId)
            ->where('is_available', true)
            ->with('category:id,name')
            ->orderBy('name')
            ->get([
                'id',
                'branch_id',
                'menu_category_id',
                'name',
                'price',
                'track_inventory',
                'stock_quantity',
                'customization_options',
                'spice_level_options',
                'soup_type_options',
            ])
            ->map(function (MenuItem $item): array {
                $customizationOptions = $item->customization_options ?? [];

                if ($customizationOptions === []) {
                    if (is_array($item->spice_level_options) && $item->spice_level_options !== []) {
                        $customizationOptions[] = [
                            'label' => 'Pedas',
                            'values' => $item->spice_level_options,
                        ];
                    }

                    if (is_array($item->soup_type_options) && $item->soup_type_options !== []) {
                        $customizationOptions[] = [
                            'label' => 'Soup',
                            'values' => $item->soup_type_options,
                        ];
                    }
                }

                return [
                    'id' => $item->id,
                    'name' => $item->name,
                    'category_name' => $item->category?->name,
                    'price' => (float) $item->price,
                    'track_inventory' => (bool) $item->track_inventory,
                    'stock_quantity' => $item->stock_quantity,
                    'customization_options' => $customizationOptions,
                ];
            })
            ->values();

        $tables = DiningTable::query()
            ->where('branch_id', $selectedBranchId)
            ->where('status', '!=', 'maintenance')
            ->orderBy('code')
            ->get(['id', 'code', 'status', 'seats'])
            ->map(fn (DiningTable $table) => [
                'id' => $table->id,
                'code' => $table->code,
                'status' => $table->status,
                'seats' => $table->seats,
            ])
            ->values();

        return Inertia::render('cashier-orders/index', [
            'branches' => $manageableBranches
                ->map(fn (Branch $branch) => [
                    'id' => $branch->id,
                    'name' => $branch->name,
                ])
                ->values(),
            'selectedBranchId' => $selectedBranchId,
            'menuItems' => $menuItems,
            'tables' => $tables,
            'orderSourceOptions' => collect(OrderSource::cases())
                ->filter(fn (OrderSource $source): bool => $source !== OrderSource::QrMenu)
                ->map(fn (OrderSource $source): array => [
                    'value' => $source->value,
                    'label' => $source->label(),
                ])
                ->values(),
            'canCreateCashierOrders' => true,
        ]);
    }

    /**
     * Store an order created by cashier without QR flow.
     */
    public function store(StoreCashierOrderRequest $request): RedirectResponse
    {
        $payload = $request->validated();
        $branch = Branch::query()->findOrFail((int) $payload['branch_id']);

        abort_unless($request->user()?->hasBranchPermission((int) $branch->id, 'manage-orders'), 403);

        $itemsPayload = collect($payload['items']);
        $requestedItemIds = $itemsPayload
            ->pluck('menu_item_id')
            ->unique()
            ->values();
        $requestedQuantitiesByItemId = $itemsPayload
            ->groupBy('menu_item_id')
            ->map(fn ($rows) => (int) collect($rows)->sum('quantity'));

        $menuItems = MenuItem::query()
            ->where('branch_id', $branch->id)
            ->where('is_available', true)
            ->whereIn('id', $requestedItemIds)
            ->get(['id', 'name', 'price', 'track_inventory', 'stock_quantity'])
            ->keyBy('id');

        if ($menuItems->count() !== $requestedItemIds->count()) {
            throw ValidationException::withMessages([
                'items' => 'Beberapa item sudah tidak tersedia. Silakan muat ulang menu.',
            ]);
        }

        $diningTable = null;

        if (isset($payload['dining_table_id']) && $payload['dining_table_id'] !== null) {
            $diningTable = DiningTable::query()
                ->where('branch_id', $branch->id)
                ->find((int) $payload['dining_table_id']);

            if ($diningTable === null || $diningTable->status === 'maintenance') {
                throw ValidationException::withMessages([
                    'dining_table_id' => 'Meja tidak valid untuk cabang ini.',
                ]);
            }
        }

        $order = DB::transaction(function () use ($branch, $diningTable, $payload, $itemsPayload, $menuItems, $requestedQuantitiesByItemId, $request): Order {
            $trackedItemIds = $menuItems
                ->filter(fn (MenuItem $item) => $item->track_inventory)
                ->keys()
                ->values();

            if ($trackedItemIds->isNotEmpty()) {
                $lockedMenuItems = MenuItem::query()
                    ->whereIn('id', $trackedItemIds)
                    ->lockForUpdate()
                    ->get(['id', 'name', 'is_available', 'stock_quantity'])
                    ->keyBy('id');

                foreach ($requestedQuantitiesByItemId as $itemId => $requestedQuantity) {
                    /** @var MenuItem|null $lockedMenuItem */
                    $lockedMenuItem = $lockedMenuItems->get((int) $itemId);

                    if ($lockedMenuItem === null) {
                        continue;
                    }

                    $availableStock = (int) ($lockedMenuItem->stock_quantity ?? 0);
                    if ($requestedQuantity > $availableStock) {
                        throw ValidationException::withMessages([
                            'items' => sprintf('Stok %s tidak mencukupi.', $lockedMenuItem->name),
                        ]);
                    }

                    $remainingStock = max($availableStock - $requestedQuantity, 0);
                    $lockedMenuItem->update([
                        'stock_quantity' => $remainingStock,
                        'is_available' => $remainingStock === 0 ? false : $lockedMenuItem->is_available,
                    ]);
                }
            }

            $order = Order::query()->create([
                'branch_id' => $branch->id,
                'dining_table_id' => $diningTable?->id,
                'order_number' => $this->generateOrderNumber($branch->id),
                'channel' => 'cashier',
                'order_source' => $payload['order_source'],
                'customer_name' => $payload['customer_name'] ?? null,
                'customer_phone' => $payload['customer_phone'] ?? null,
                'notes' => $payload['notes'] ?? null,
                'status' => OrderStatus::Confirmed->value,
                'subtotal' => 0,
                'tax_amount' => 0,
                'service_amount' => 0,
                'discount_amount' => 0,
                'total_amount' => 0,
                'placed_at' => now(),
            ]);

            $subtotal = 0.0;

            $itemsPayload->each(function (array $itemPayload) use (&$subtotal, $order, $menuItems): void {
                /** @var MenuItem $menuItem */
                $menuItem = $menuItems->get((int) $itemPayload['menu_item_id']);
                $quantity = (int) $itemPayload['quantity'];
                $unitPrice = (float) $menuItem->price;
                $lineSubtotal = round($unitPrice * $quantity, 2);

                OrderItem::query()->create([
                    'order_id' => $order->id,
                    'menu_item_id' => $menuItem->id,
                    'item_name' => $menuItem->name,
                    'quantity' => $quantity,
                    'unit_price' => $unitPrice,
                    'line_subtotal' => $lineSubtotal,
                    'notes' => $itemPayload['notes'] ?? null,
                ]);

                $subtotal += $lineSubtotal;
            });

            $taxServiceChargeService = new TaxServiceChargeService;
            $totals = $taxServiceChargeService->calculateTotals($subtotal, 0.0, $branch);

            $order->update($totals);

            OrderStatusLog::query()->create([
                'order_id' => $order->id,
                'from_status' => null,
                'to_status' => OrderStatus::Confirmed->value,
                'changed_by_user_id' => $request->user()?->id,
                'changed_at' => now(),
            ]);

            if ($diningTable !== null) {
                $diningTable->update(['status' => 'occupied']);
            }

            return $order;
        });

        broadcast(new OperationsUpdated(
            branchId: (int) $order->branch_id,
            reason: 'cashier-order.created',
            orderId: (int) $order->id,
        ));

        Inertia::flash('toast', ['type' => 'success', 'message' => __('Cashier order created.')]);

        return to_route('cashier-orders.index', [
            'branch_id' => $order->branch_id,
        ]);
    }

    /**
     * Generate a daily unique order number per branch.
     */
    private function generateOrderNumber(int $branchId): string
    {
        $dateStamp = now()->format('Ymd');
        $counter = Order::query()
            ->where('branch_id', $branchId)
            ->whereDate('created_at', now()->toDateString())
            ->count() + 1;

        do {
            $orderNumber = sprintf('ORD-%s-%04d', $dateStamp, $counter);
            $counter++;
        } while (Order::query()
            ->where('branch_id', $branchId)
            ->where('order_number', $orderNumber)
            ->exists());

        return $orderNumber;
    }
}
