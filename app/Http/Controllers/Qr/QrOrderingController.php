<?php

namespace App\Http\Controllers\Qr;

use App\Enums\OrderStatus;
use App\Http\Controllers\Controller;
use App\Http\Requests\Qr\StoreQrOrderRequest;
use App\Models\DiningTable;
use App\Models\MenuCategory;
use App\Models\MenuItem;
use App\Models\Order;
use App\Models\OrderItem;
use App\Models\OrderStatusLog;
use Illuminate\Http\RedirectResponse;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use Inertia\Response;

class QrOrderingController extends Controller
{
    /**
     * Display the QR menu page for a specific table.
     */
    public function showMenu(DiningTable $dining_table): Response
    {
        $branch = $dining_table->branch;

        abort_if($branch === null || ! $branch->is_active, 404);

        $categories = MenuCategory::query()
            ->where('branch_id', $branch->id)
            ->where('is_active', true)
            ->orderBy('sort_order')
            ->orderBy('name')
            ->with([
                'menuItems' => fn ($query) => $query
                    ->where('is_available', true)
                    ->orderBy('name'),
            ])
            ->get()
            ->map(fn (MenuCategory $category) => [
                'id' => $category->id,
                'name' => $category->name,
                'items' => $category->menuItems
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
                            'description' => $item->description,
                            'price' => (float) $item->price,
                            'image_url' => $item->image_url,
                            'track_inventory' => $item->track_inventory,
                            'stock_quantity' => $item->stock_quantity,
                            'customization_options' => $customizationOptions,
                        ];
                    })
                    ->values(),
            ])
            ->values();

        return Inertia::render('qr/menu', [
            'table' => [
                'id' => $dining_table->id,
                'code' => $dining_table->code,
                'qr_token' => $dining_table->qr_token,
            ],
            'branch' => [
                'id' => $branch->id,
                'name' => $branch->name,
                'address' => $branch->address,
            ],
            'categories' => $categories,
        ]);
    }

    /**
     * Store a guest order submitted from a QR menu page.
     */
    public function store(StoreQrOrderRequest $request, DiningTable $dining_table): RedirectResponse
    {
        $branch = $dining_table->branch;

        abort_if($branch === null, 404);

        $payload = $request->validated();
        $itemsPayload = collect($payload['items']);
        $requestedItemIds = $itemsPayload
            ->pluck('menu_item_id')
            ->unique()
            ->values();

        $menuItems = MenuItem::query()
            ->where('branch_id', $branch->id)
            ->where('is_available', true)
            ->whereIn('id', $requestedItemIds)
            ->get(['id', 'name', 'price'])
            ->keyBy('id');

        if ($menuItems->count() !== $requestedItemIds->count()) {
            throw ValidationException::withMessages([
                'items' => 'Beberapa item sudah tidak tersedia. Silakan muat ulang menu.',
            ]);
        }

        $order = DB::transaction(function () use ($branch, $dining_table, $payload, $itemsPayload, $menuItems): Order {
            $order = Order::query()->create([
                'team_id' => $branch->team_id,
                'branch_id' => $branch->id,
                'dining_table_id' => $dining_table->id,
                'order_number' => $this->generateOrderNumber($branch->id),
                'channel' => 'qr',
                'customer_name' => $payload['customer_name'] ?? null,
                'customer_phone' => $payload['customer_phone'] ?? null,
                'notes' => $payload['notes'] ?? null,
                'status' => OrderStatus::New->value,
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

            $order->update([
                'subtotal' => $subtotal,
                'total_amount' => $subtotal,
            ]);

            OrderStatusLog::query()->create([
                'order_id' => $order->id,
                'from_status' => null,
                'to_status' => OrderStatus::New->value,
                'changed_by_user_id' => null,
                'changed_at' => now(),
            ]);

            $dining_table->update(['status' => 'occupied']);

            return $order;
        });

        return to_route('qr-orders.show', [
            'dining_table' => $dining_table->qr_token,
            'order' => $order->id,
        ]);
    }

    /**
     * Display status details for a submitted QR order.
     */
    public function showOrder(DiningTable $dining_table, Order $order): Response
    {
        abort_unless(
            $order->dining_table_id === $dining_table->id
                && $order->branch_id === $dining_table->branch_id,
            404,
        );

        $order->load([
            'items:id,order_id,item_name,quantity,unit_price,line_subtotal,notes',
            'statusLogs:id,order_id,from_status,to_status,changed_by_user_id,changed_at',
            'statusLogs.changedBy:id,name',
        ]);

        $status = OrderStatus::tryFrom($order->status);

        return Inertia::render('qr/order-status', [
            'table' => [
                'code' => $dining_table->code,
                'qr_token' => $dining_table->qr_token,
            ],
            'branch' => [
                'name' => $dining_table->branch?->name,
            ],
            'order' => [
                'id' => $order->id,
                'order_number' => $order->order_number,
                'status' => $order->status,
                'status_label' => $status?->label() ?? str($order->status)->headline()->toString(),
                'customer_name' => $order->customer_name,
                'customer_phone' => $order->customer_phone,
                'notes' => $order->notes,
                'subtotal' => (float) $order->subtotal,
                'total_amount' => (float) $order->total_amount,
                'placed_at' => $order->placed_at?->toIso8601String(),
                'items' => $order->items
                    ->map(fn (OrderItem $item) => [
                        'id' => $item->id,
                        'item_name' => $item->item_name,
                        'quantity' => $item->quantity,
                        'unit_price' => (float) $item->unit_price,
                        'line_subtotal' => (float) $item->line_subtotal,
                        'notes' => $item->notes,
                    ])
                    ->values(),
            ],
            'statusTimeline' => $order->statusLogs
                ->sortBy('changed_at')
                ->values()
                ->map(fn (OrderStatusLog $log) => [
                    'from_status' => $log->from_status,
                    'to_status' => $log->to_status,
                    'to_status_label' => OrderStatus::tryFrom($log->to_status)?->label()
                        ?? str($log->to_status)->headline()->toString(),
                    'changed_at' => $log->changed_at?->toIso8601String(),
                    'changed_by' => $log->changedBy?->name,
                ]),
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
