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
use App\Models\OrderStatusLog;
use App\Models\Recipe;
use App\Models\User;

it('deducts ingredient stock when an order is completed through the order flow', function () {
    $owner = User::factory()->create();
    $branch = Branch::factory()->create([
        'user_id' => $owner->id,
    ]);
    $table = DiningTable::factory()->create([
        'branch_id' => $branch->id,
        'status' => 'occupied',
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
        'unit' => 'kg',
        'stock_quantity' => 10,
        'min_stock_level' => 0,
    ]);

    $recipe = Recipe::query()->create([
        'menu_item_id' => $menuItem->id,
        'branch_id' => $branch->id,
        'yield_quantity' => 1,
    ]);

    $recipe->ingredients()->create([
        'ingredient_id' => $ingredient->id,
        'quantity' => 0.5,
        'unit' => 'kg',
        'conversion_factor' => 1,
        'waste_factor' => 0,
    ]);

    $order = Order::query()->create([
        'branch_id' => $branch->id,
        'dining_table_id' => $table->id,
        'order_number' => 'ORD-TEST-001',
        'channel' => 'cashier',
        'customer_name' => 'Owner Test',
        'status' => OrderStatus::Served->value,
        'subtotal' => 100000,
        'tax_amount' => 0,
        'service_amount' => 0,
        'discount_amount' => 0,
        'total_amount' => 100000,
        'placed_at' => now(),
    ]);

    OrderItem::query()->create([
        'order_id' => $order->id,
        'menu_item_id' => $menuItem->id,
        'item_name' => $menuItem->name,
        'quantity' => 2,
        'unit_price' => 50000,
        'line_subtotal' => 100000,
        'notes' => null,
    ]);

    OrderStatusLog::query()->create([
        'order_id' => $order->id,
        'from_status' => OrderStatus::Ready->value,
        'to_status' => OrderStatus::Served->value,
        'changed_by_user_id' => $owner->id,
        'changed_at' => now(),
    ]);

    $this->actingAs($owner);

    $this->patch(route('orders.update-status', $order), [
        'status' => OrderStatus::Completed->value,
    ])->assertRedirect();

    $this->assertDatabaseHas('stock_transactions', [
        'ingredient_id' => $ingredient->id,
        'type' => StockTransactionType::OrderDeduction->value,
        'quantity_change' => -1,
        'reference_type' => Order::class,
        'reference_id' => $order->id,
    ]);

    expect((float) $ingredient->fresh()->stock_quantity)->toBe(9.0)
        ->and($order->fresh()->ingredient_inventory_deducted_at)->not->toBeNull();
});
