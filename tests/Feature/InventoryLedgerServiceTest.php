<?php

use App\Enums\OrderStatus;
use App\Enums\StockTransactionType;
use App\Models\Branch;
use App\Models\DiningTable;
use App\Models\Ingredient;
use App\Models\MenuCategory;
use App\Models\MenuItem;
use App\Models\Order;
use App\Models\OrderItem;
use App\Models\Recipe;
use App\Models\User;
use App\Services\InventoryLedgerService;

it('deducts completed orders only once even when the ledger service is called multiple times', function () {
    $owner = User::factory()->create();
    $branch = Branch::factory()->create([
        'user_id' => $owner->id,
    ]);
    $table = DiningTable::factory()->create([
        'branch_id' => $branch->id,
    ]);
    $category = MenuCategory::factory()->create([
        'branch_id' => $branch->id,
    ]);
    $menuItem = MenuItem::factory()->create([
        'branch_id' => $branch->id,
        'menu_category_id' => $category->id,
        'track_inventory' => false,
        'stock_quantity' => null,
    ]);
    $ingredient = Ingredient::factory()->create([
        'user_id' => $owner->id,
        'branch_id' => $branch->id,
        'unit' => 'pcs',
        'stock_quantity' => 20,
        'min_stock_level' => 0,
    ]);

    $recipe = Recipe::query()->create([
        'menu_item_id' => $menuItem->id,
        'branch_id' => $branch->id,
        'yield_quantity' => 1,
    ]);

    $recipe->ingredients()->create([
        'ingredient_id' => $ingredient->id,
        'quantity' => 2,
        'unit' => 'pcs',
        'conversion_factor' => 1,
        'waste_factor' => 0,
    ]);

    $order = Order::query()->create([
        'branch_id' => $branch->id,
        'dining_table_id' => $table->id,
        'order_number' => 'ORD-TEST-002',
        'channel' => 'qr',
        'status' => OrderStatus::Completed->value,
        'subtotal' => 80000,
        'tax_amount' => 0,
        'service_amount' => 0,
        'discount_amount' => 0,
        'total_amount' => 80000,
        'placed_at' => now(),
    ]);

    OrderItem::query()->create([
        'order_id' => $order->id,
        'menu_item_id' => $menuItem->id,
        'item_name' => $menuItem->name,
        'quantity' => 3,
        'unit_price' => 80000,
        'line_subtotal' => 80000,
        'notes' => null,
    ]);

    /** @var InventoryLedgerService $service */
    $service = app(InventoryLedgerService::class);

    $service->recordOrderDeduction($order);
    $service->recordOrderDeduction($order->fresh());

    expect((float) $ingredient->fresh()->stock_quantity)->toBe(14.0)
        ->and(Order::query()->findOrFail($order->id)->ingredient_inventory_deducted_at)->not->toBeNull();

    $this->assertDatabaseCount('stock_transactions', 1);
    $this->assertDatabaseHas('stock_transactions', [
        'ingredient_id' => $ingredient->id,
        'type' => StockTransactionType::OrderDeduction->value,
        'quantity_change' => -6,
    ]);
});
