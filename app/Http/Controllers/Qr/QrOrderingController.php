<?php

namespace App\Http\Controllers\Qr;

use App\Enums\OrderSource;
use App\Enums\OrderStatus;
use App\Events\OperationsUpdated;
use App\Http\Controllers\Controller;
use App\Http\Requests\Qr\StoreQrOrderRequest;
use App\Models\DiningTable;
use App\Models\MenuCategory;
use App\Models\MenuItem;
use App\Models\Order;
use App\Models\OrderItem;
use App\Models\OrderStatusLog;
use App\Models\PromoVoucher;
use App\Services\PromoService;
use App\Services\TaxServiceChargeService;
use App\Support\BranchBranding;
use App\Support\CustomerPhoneNormalizer;
use App\Support\MenuImageResolver;
use Illuminate\Http\RedirectResponse;
use Illuminate\Support\Collection;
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
                            'image_url' => MenuImageResolver::resolve($item->image_url),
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
                'currency_code' => $branch->currency_code,
            ],
            'branding' => BranchBranding::forBranch($branch),
            'categories' => $categories,
        ]);
    }

    /**
     * Display the cart management page for a specific table.
     */
    public function showCart(
        DiningTable $dining_table,
        PromoService $promoService,
        TaxServiceChargeService $taxServiceChargeService,
    ): Response {
        $branch = $dining_table->branch;

        abort_if($branch === null || ! $branch->is_active, 404);

        $taxConfiguration = $taxServiceChargeService->getConfiguration($branch);

        return Inertia::render('qr/cart', [
            'table' => [
                'id' => $dining_table->id,
                'code' => $dining_table->code,
                'qr_token' => $dining_table->qr_token,
            ],
            'branch' => [
                'id' => $branch->id,
                'name' => $branch->name,
                'address' => $branch->address,
                'currency_code' => $branch->currency_code,
            ],
            'branding' => BranchBranding::forBranch($branch),
            'activePromos' => $promoService->buildActivePromoDisplayPayload($branch)->all(),
            'taxServiceCharge' => [
                'is_tax_active' => (bool) $taxConfiguration->is_tax_active,
                'tax_type' => $taxConfiguration->tax_type,
                'tax_rate' => (float) $taxConfiguration->tax_rate,
                'is_service_charge_active' => (bool) $taxConfiguration->is_service_charge_active,
                'service_charge_type' => $taxConfiguration->service_charge_type,
                'service_charge_rate' => (float) $taxConfiguration->service_charge_rate,
            ],
        ]);
    }

    /**
     * Store a guest order submitted from a QR menu page.
     */
    public function store(StoreQrOrderRequest $request, DiningTable $dining_table, PromoService $promoService): RedirectResponse
    {
        $branch = $dining_table->branch;

        abort_if($branch === null, 404);

        $payload = $request->validated();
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
                'items' => 'Some items are no longer available. Please reload the menu.',
            ]);
        }

        foreach ($requestedQuantitiesByItemId as $itemId => $requestedQuantity) {
            /** @var MenuItem|null $menuItem */
            $menuItem = $menuItems->get((int) $itemId);

            if ($menuItem === null || ! $menuItem->track_inventory) {
                continue;
            }

            $availableStock = (int) ($menuItem->stock_quantity ?? 0);
            if ($requestedQuantity > $availableStock) {
                throw ValidationException::withMessages([
                    'items' => sprintf('%s does not have enough stock.', $menuItem->name),
                ]);
            }
        }

        $baseOrderItems = $itemsPayload->map(function (array $itemPayload) use ($menuItems): array {
            /** @var MenuItem $menuItem */
            $menuItem = $menuItems->get((int) $itemPayload['menu_item_id']);
            $quantity = (int) $itemPayload['quantity'];
            $unitPrice = round((float) $menuItem->price, 2);

            return [
                'menu_item_id' => (int) $menuItem->id,
                'item_name' => $menuItem->name,
                'quantity' => $quantity,
                'unit_price' => $unitPrice,
                'line_subtotal' => round($unitPrice * $quantity, 2),
                'notes' => $itemPayload['notes'] ?? null,
            ];
        })->values();

        $promotionResult = $promoService->resolvePromotion(
            $branch,
            $baseOrderItems,
            OrderSource::QrMenu->value,
            $payload['customer_phone'] ?? null,
            $payload['promo_code'] ?? null,
        );

        $bonusOrderItems = collect($promotionResult['bonus_items'] ?? []);
        $bonusMenuItemIds = $bonusOrderItems
            ->pluck('menu_item_id')
            ->map(fn ($menuItemId): int => (int) $menuItemId)
            ->diff($menuItems->keys())
            ->values();

        if ($bonusMenuItemIds->isNotEmpty()) {
            $bonusMenuItems = MenuItem::query()
                ->where('branch_id', $branch->id)
                ->where('is_available', true)
                ->whereIn('id', $bonusMenuItemIds)
                ->get(['id', 'name', 'price', 'track_inventory', 'stock_quantity'])
                ->keyBy('id');

            if ($bonusMenuItems->count() !== $bonusMenuItemIds->count()) {
                throw ValidationException::withMessages([
                    'promo_code' => 'This promo cannot be used because a bonus item is currently unavailable.',
                ]);
            }

            $menuItems = $menuItems->merge($bonusMenuItems);
        }

        $requestedQuantitiesByItemId = $baseOrderItems
            ->concat($bonusOrderItems)
            ->groupBy('menu_item_id')
            ->map(fn (Collection $rows) => (int) $rows->sum('quantity'));

        $order = DB::transaction(function () use (
            $branch,
            $dining_table,
            $payload,
            $menuItems,
            $requestedQuantitiesByItemId,
            $baseOrderItems,
            $bonusOrderItems,
            $promotionResult,
            $promoService,
        ): Order {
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
                            'items' => sprintf('%s does not have enough stock.', $lockedMenuItem->name),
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
                'dining_table_id' => $dining_table->id,
                'order_number' => $this->generateOrderNumber($branch->id),
                'channel' => 'qr',
                'order_source' => OrderSource::QrMenu->value,
                'customer_name' => $payload['customer_name'] ?? null,
                'customer_phone' => $payload['customer_phone'] ?? null,
                'customer_phone_normalized' => CustomerPhoneNormalizer::normalize($payload['customer_phone'] ?? null),
                'notes' => $payload['notes'] ?? null,
                'status' => OrderStatus::New->value,
                'subtotal' => 0,
                'tax_amount' => 0,
                'service_amount' => 0,
                'discount_amount' => 0,
                'promo_voucher_id' => null,
                'applied_promo_code' => null,
                'applied_promo_name' => null,
                'applied_promo_campaign_type' => null,
                'applied_promo_summary' => null,
                'applied_promo_snapshot' => null,
                'total_amount' => 0,
                'placed_at' => now(),
            ]);

            $finalOrderItems = $baseOrderItems
                ->concat($bonusOrderItems)
                ->values();

            $subtotal = 0.0;

            $finalOrderItems->each(function (array $itemPayload) use (&$subtotal, $order): void {
                $lineSubtotal = round((float) $itemPayload['line_subtotal'], 2);

                OrderItem::query()->create([
                    'order_id' => $order->id,
                    'menu_item_id' => (int) $itemPayload['menu_item_id'],
                    'item_name' => $itemPayload['item_name'],
                    'quantity' => (int) $itemPayload['quantity'],
                    'unit_price' => round((float) $itemPayload['unit_price'], 2),
                    'line_subtotal' => $lineSubtotal,
                    'notes' => $itemPayload['notes'] ?? null,
                ]);

                $subtotal += $lineSubtotal;
            });

            $discountAmount = round((float) ($promotionResult['discount_amount'] ?? 0), 2);

            // Apply tax and service charge
            $taxServiceChargeService = new TaxServiceChargeService;
            $totals = $taxServiceChargeService->calculateTotals($subtotal, $discountAmount, $branch);

            $order->update([
                ...$totals,
                'promo_voucher_id' => $promotionResult['promo_id'] ?? null,
                'applied_promo_code' => $promotionResult['code'] ?? null,
                'applied_promo_name' => $promotionResult['name'] ?? null,
                'applied_promo_campaign_type' => $promotionResult['campaign_type'] ?? null,
                'applied_promo_summary' => $promotionResult['summary'] ?? null,
                'applied_promo_snapshot' => $promotionResult === null ? null : [
                    'discount_amount' => $discountAmount,
                    'summary' => $promotionResult['summary'] ?? null,
                    'bonus_items' => $bonusOrderItems->values()->all(),
                ],
            ]);

            if (($promotionResult['promo'] ?? null) instanceof PromoVoucher) {
                $promoService->recordUsage($promotionResult['promo']);
            }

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

        broadcast(new OperationsUpdated(
            branchId: (int) $order->branch_id,
            reason: 'qr-order.created',
            orderId: (int) $order->id,
        ));

        return to_route('qr-orders.show', [
            'dining_table' => $dining_table->qr_token,
            'order' => $order->public_token,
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
                'currency_code' => $dining_table->branch?->currency_code,
            ],
            'branding' => BranchBranding::forBranch($dining_table->branch),
            'order' => [
                'public_token' => $order->public_token,
                'order_number' => $order->order_number,
                'status' => $order->status,
                'status_label' => $status?->label() ?? str($order->status)->headline()->toString(),
                'customer_name' => $order->customer_name,
                'customer_phone' => $order->customer_phone,
                'notes' => $order->notes,
                'subtotal' => (float) $order->subtotal,
                'discount_amount' => (float) $order->discount_amount,
                'tax_amount' => (float) $order->tax_amount,
                'service_amount' => (float) $order->service_amount,
                'total_amount' => (float) $order->total_amount,
                'applied_promo_name' => $order->applied_promo_name,
                'applied_promo_summary' => $order->applied_promo_summary,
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
