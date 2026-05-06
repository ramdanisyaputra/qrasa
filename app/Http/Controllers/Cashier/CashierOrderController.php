<?php

namespace App\Http\Controllers\Cashier;

use App\Enums\OrderSource;
use App\Enums\OrderStatus;
use App\Events\OperationsUpdated;
use App\Events\OrderStatusUpdated;
use App\Http\Controllers\Controller;
use App\Http\Requests\Cashier\StoreCashierOrderRequest;
use App\Models\Branch;
use App\Models\DiningTable;
use App\Models\MenuItem;
use App\Models\Order;
use App\Models\OrderItem;
use App\Models\OrderStatusLog;
use App\Models\Payment;
use App\Models\PromoVoucher;
use App\Services\PromoService;
use App\Services\TaxServiceChargeService;
use App\Support\BranchUrlScope;
use App\Support\CustomerPhoneNormalizer;
use App\Support\PreferredBranchResolver;
use Illuminate\Database\Eloquent\Collection;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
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
            ->get(['id', 'name', 'slug', 'user_id', 'currency_code']);
    }

    /**
     * Show cashier order creation page.
     */
    public function index(
        Request $request,
        PreferredBranchResolver $preferredBranchResolver,
        PromoService $promoService,
    ): Response {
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
                'image_url',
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
                    'image_url' => $this->resolveMenuImageUrl($item->image_url),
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
                    'slug' => $branch->slug,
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
            'activePromos' => $promoService->buildActivePromoDisplayPayload(
                $manageableBranches->firstWhere('id', $selectedBranchId),
            )->all(),
            'canCreateCashierOrders' => true,
            'canRecordPayments' => $request->user()?->hasBranchPermission((int) $selectedBranchId, 'manage-payments') ?? false,
            'paymentMethodOptions' => [
                ['value' => 'cash', 'label' => 'Cash'],
                ['value' => 'manual_transfer', 'label' => 'Manual Transfer'],
                ['value' => 'qris', 'label' => 'QRIS'],
                ['value' => 'card', 'label' => 'Card'],
                ['value' => 'ewallet', 'label' => 'E-Wallet'],
            ],
        ]);
    }

    /**
     * Store an order created by cashier without QR flow.
     */
    public function store(StoreCashierOrderRequest $request, PromoService $promoService): RedirectResponse
    {
        $payload = $request->validated();
        $branch = Branch::query()->findOrFail((int) $payload['branch_id']);
        $checkoutAction = (string) ($payload['checkout_action'] ?? 'save');
        $shouldRecordPayment = in_array($checkoutAction, ['pay', 'pay_print'], true);

        abort_unless($request->user()?->hasBranchPermission((int) $branch->id, 'manage-orders'), 403);
        abort_if($shouldRecordPayment && ! ($request->user()?->hasBranchPermission((int) $branch->id, 'manage-payments') ?? false), 403);

        $itemsPayload = collect($payload['items']);
        $requestedItemIds = $itemsPayload
            ->pluck('menu_item_id')
            ->unique()
            ->values();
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

        $diningTable = null;

        if (isset($payload['dining_table_id']) && $payload['dining_table_id'] !== null) {
            $diningTable = DiningTable::query()
                ->where('branch_id', $branch->id)
                ->find((int) $payload['dining_table_id']);

            if ($diningTable === null || $diningTable->status === 'maintenance') {
                throw ValidationException::withMessages([
                    'dining_table_id' => 'The selected table is not valid for this branch.',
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
            (string) $payload['order_source'],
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
            ->map(fn ($rows) => (int) collect($rows)->sum('quantity'));

        $payment = null;
        $completedFromStatus = null;

        $order = DB::transaction(function () use (
            $branch,
            $diningTable,
            $payload,
            $menuItems,
            $requestedQuantitiesByItemId,
            $request,
            $baseOrderItems,
            $bonusOrderItems,
            $promotionResult,
            $promoService,
            $shouldRecordPayment,
            &$payment,
            &$completedFromStatus,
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
                'dining_table_id' => $diningTable?->id,
                'order_number' => $this->generateOrderNumber($branch->id),
                'channel' => 'cashier',
                'order_source' => $payload['order_source'],
                'customer_name' => $payload['customer_name'] ?? null,
                'customer_phone' => $payload['customer_phone'] ?? null,
                'customer_phone_normalized' => CustomerPhoneNormalizer::normalize($payload['customer_phone'] ?? null),
                'notes' => $payload['notes'] ?? null,
                'status' => OrderStatus::Confirmed->value,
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

            $taxServiceChargeService = new TaxServiceChargeService;
            $discountAmount = round((float) ($promotionResult['discount_amount'] ?? 0), 2);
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
                'to_status' => OrderStatus::Confirmed->value,
                'changed_by_user_id' => $request->user()?->id,
                'changed_at' => now(),
            ]);

            if ($diningTable !== null) {
                $diningTable->update(['status' => 'occupied']);
            }

            if ($shouldRecordPayment) {
                $payment = $this->recordFullPaymentForCashierOrder(
                    order: $order->refresh(),
                    payload: $payload,
                    changedByUserId: $request->user()?->id,
                );
                $completedFromStatus = OrderStatus::Confirmed;
            }

            return $order;
        });

        $order->refresh();

        if ($completedFromStatus instanceof OrderStatus) {
            event(new OrderStatusUpdated(
                order: $order,
                previousStatus: $completedFromStatus,
                newStatus: OrderStatus::Completed,
                changedByUserId: $request->user()?->id,
            ));
        }

        broadcast(new OperationsUpdated(
            branchId: (int) $order->branch_id,
            reason: $payment instanceof Payment ? 'cashier-order.paid' : 'cashier-order.created',
            orderId: (int) $order->id,
        ));

        Inertia::flash('toast', [
            'type' => 'success',
            'message' => $payment instanceof Payment
                ? __('Cashier order created and paid.')
                : __('Cashier order created.'),
        ]);

        if ($checkoutAction === 'pay_print' && $payment instanceof Payment) {
            Inertia::flash('receiptUrl', route('payments.receipt', $payment));
        }

        return to_route('cashier-orders.index', BranchUrlScope::query((int) $order->branch_id));
    }

    /**
     * Record a full paid payment for a cashier order inside the order transaction.
     *
     * @param  array<string, mixed>  $payload
     */
    private function recordFullPaymentForCashierOrder(Order $order, array $payload, ?int $changedByUserId): Payment
    {
        $payment = Payment::query()->create([
            'order_id' => $order->id,
            'method' => $payload['payment_method'] ?? 'cash',
            'provider' => null,
            'status' => 'paid',
            'reference' => $payload['payment_reference'] ?? null,
            'amount' => round((float) $order->total_amount, 2),
            'paid_at' => now(),
            'meta' => [
                'source' => 'cashier_direct_checkout',
                'checkout_action' => $payload['checkout_action'] ?? 'pay',
            ],
        ]);

        $order->update([
            'paid_at' => now(),
            'status' => OrderStatus::Completed->value,
        ]);

        OrderStatusLog::query()->create([
            'order_id' => $order->id,
            'from_status' => OrderStatus::Confirmed->value,
            'to_status' => OrderStatus::Completed->value,
            'changed_by_user_id' => $changedByUserId,
            'changed_at' => now(),
        ]);

        if ($order->diningTable !== null) {
            $order->diningTable->update(['status' => 'available']);
        }

        return $payment;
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

    /**
     * Resolve a stored menu image path into a browser-accessible URL.
     */
    private function resolveMenuImageUrl(?string $image): ?string
    {
        if ($image === null) {
            return null;
        }

        if (Str::startsWith($image, ['http://', 'https://', '/storage/'])) {
            return $image;
        }

        return '/storage/'.ltrim($image, '/');
    }
}
