<?php

use App\Enums\OrderStatus;
use App\Models\Branch;
use App\Models\DiningTable;
use App\Models\MenuCategory;
use App\Models\MenuItem;
use App\Models\Order;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Inertia\Testing\AssertableInertia as Assert;

uses(RefreshDatabase::class);

function createQrMenuSetup(): array
{
    /** @var User $owner */
    $owner = User::factory()->create();

    $branch = Branch::factory()->create([
        'team_id' => $owner->currentTeam->id,
        'is_active' => true,
    ]);

    $table = DiningTable::factory()->create([
        'branch_id' => $branch->id,
        'code' => 'A7',
    ]);

    $category = MenuCategory::factory()->create([
        'branch_id' => $branch->id,
        'name' => 'Makanan',
        'is_active' => true,
    ]);

    $item = MenuItem::factory()->create([
        'branch_id' => $branch->id,
        'menu_category_id' => $category->id,
        'name' => 'Nasi Goreng Spesial',
        'price' => 45000,
        'is_available' => true,
        'track_inventory' => false,
        'stock_quantity' => null,
    ]);

    return [$owner, $branch, $table, $category, $item];
}

test('guests can access qr menu page by table token', function () {
    [, , $table] = createQrMenuSetup();

    $response = $this->get(route('qr-menu.show', ['dining_table' => $table->qr_token]));

    $response->assertSuccessful();
});

test('qr menu exposes admin-defined customization options', function () {
    [, , $table, , $item] = createQrMenuSetup();

    $item->update([
        'customization_options' => [
            ['label' => 'Pedas', 'values' => ['1', '2', '3']],
            ['label' => 'Soup', 'values' => ['Shoyu', 'Miso']],
        ],
    ]);

    $this->get(route('qr-menu.show', ['dining_table' => $table->qr_token]))
        ->assertInertia(fn (Assert $page) => $page
            ->component('qr/menu')
            ->where('categories.0.items.0.customization_options.0.label', 'Pedas')
            ->where('categories.0.items.0.customization_options.1.values', ['Shoyu', 'Miso']));
});

test('guests can submit qr orders', function () {
    [, , $table, , $item] = createQrMenuSetup();

    $response = $this->post(route('qr-orders.store', [
        'dining_table' => $table->qr_token,
    ]), [
        'customer_name' => 'Budi',
        'customer_phone' => '081234567890',
        'notes' => 'Cepat ya',
        'items' => [
            [
                'menu_item_id' => $item->id,
                'quantity' => 2,
                'notes' => 'Tanpa acar',
            ],
        ],
    ]);

    $order = Order::query()->first();

    expect($order)->not->toBeNull();

    $response->assertRedirect(route('qr-orders.show', [
        'dining_table' => $table->qr_token,
        'order' => $order?->id,
    ]));

    $this->assertDatabaseHas('orders', [
        'id' => $order?->id,
        'status' => OrderStatus::New->value,
        'channel' => 'qr',
        'customer_name' => 'Budi',
        'customer_phone' => '081234567890',
        'dining_table_id' => $table->id,
    ]);

    $this->assertDatabaseHas('order_items', [
        'order_id' => $order?->id,
        'menu_item_id' => $item->id,
        'quantity' => 2,
        'item_name' => 'Nasi Goreng Spesial',
    ]);

    $this->assertDatabaseHas('order_status_logs', [
        'order_id' => $order?->id,
        'from_status' => null,
        'to_status' => OrderStatus::New->value,
    ]);

    $this->assertDatabaseHas('dining_tables', [
        'id' => $table->id,
        'status' => 'occupied',
    ]);
});

test('guests can submit the same menu item with different options', function () {
    [, , $table, , $item] = createQrMenuSetup();

    $response = $this->post(route('qr-orders.store', [
        'dining_table' => $table->qr_token,
    ]), [
        'items' => [
            [
                'menu_item_id' => $item->id,
                'quantity' => 1,
                'notes' => 'Pedas: 1 | Level: Medium',
            ],
            [
                'menu_item_id' => $item->id,
                'quantity' => 1,
                'notes' => 'Pedas: 3 | Level: Large',
            ],
        ],
    ]);

    $order = Order::query()->first();

    expect($order)->not->toBeNull();

    $response->assertRedirect(route('qr-orders.show', [
        'dining_table' => $table->qr_token,
        'order' => $order?->id,
    ]));

    $this->assertDatabaseCount('order_items', 2);

    $this->assertDatabaseHas('order_items', [
        'order_id' => $order?->id,
        'menu_item_id' => $item->id,
        'quantity' => 1,
        'notes' => 'Pedas: 1 | Level: Medium',
    ]);

    $this->assertDatabaseHas('order_items', [
        'order_id' => $order?->id,
        'menu_item_id' => $item->id,
        'quantity' => 1,
        'notes' => 'Pedas: 3 | Level: Large',
    ]);
});

test('unavailable menu items are rejected during qr checkout', function () {
    [, , $table, , $item] = createQrMenuSetup();

    $item->update(['is_available' => false]);

    $response = $this
        ->from(route('qr-menu.show', ['dining_table' => $table->qr_token]))
        ->post(route('qr-orders.store', [
            'dining_table' => $table->qr_token,
        ]), [
            'items' => [
                [
                    'menu_item_id' => $item->id,
                    'quantity' => 1,
                ],
            ],
        ]);

    $response
        ->assertRedirect(route('qr-menu.show', ['dining_table' => $table->qr_token]))
        ->assertSessionHasErrors('items.0.menu_item_id');

    $this->assertDatabaseCount('orders', 0);
});

test('order status page is isolated by table token', function () {
    [, $branch, $tableOne, $category, $item] = createQrMenuSetup();

    $tableTwo = DiningTable::factory()->create([
        'branch_id' => $branch->id,
        'code' => 'B9',
    ]);

    $order = Order::query()->create([
        'team_id' => $branch->team_id,
        'branch_id' => $branch->id,
        'dining_table_id' => $tableOne->id,
        'order_number' => 'ORD-'.now()->format('Ymd').'-0001',
        'channel' => 'qr',
        'customer_name' => 'Guest',
        'notes' => null,
        'status' => OrderStatus::New->value,
        'subtotal' => 45000,
        'tax_amount' => 0,
        'service_amount' => 0,
        'discount_amount' => 0,
        'total_amount' => 45000,
        'placed_at' => now(),
    ]);

    $order->items()->create([
        'menu_item_id' => $item->id,
        'item_name' => $item->name,
        'quantity' => 1,
        'unit_price' => 45000,
        'line_subtotal' => 45000,
        'notes' => null,
    ]);

    $response = $this->get(route('qr-orders.show', [
        'dining_table' => $tableTwo->qr_token,
        'order' => $order->id,
    ]));

    $response->assertNotFound();
});

test('tracked inventory is deducted when qr order is submitted', function () {
    [, , $table, , $item] = createQrMenuSetup();

    $item->update([
        'track_inventory' => true,
        'stock_quantity' => 10,
    ]);

    $response = $this->post(route('qr-orders.store', [
        'dining_table' => $table->qr_token,
    ]), [
        'items' => [
            [
                'menu_item_id' => $item->id,
                'quantity' => 3,
            ],
        ],
    ]);

    $response->assertRedirect();

    $this->assertDatabaseHas('menu_items', [
        'id' => $item->id,
        'stock_quantity' => 7,
    ]);
});

test('qr order is rejected when tracked inventory is insufficient', function () {
    [, , $table, , $item] = createQrMenuSetup();

    $item->update([
        'track_inventory' => true,
        'stock_quantity' => 2,
    ]);

    $response = $this
        ->from(route('qr-menu.show', ['dining_table' => $table->qr_token]))
        ->post(route('qr-orders.store', [
            'dining_table' => $table->qr_token,
        ]), [
            'items' => [
                [
                    'menu_item_id' => $item->id,
                    'quantity' => 3,
                ],
            ],
        ]);

    $response
        ->assertRedirect(route('qr-menu.show', ['dining_table' => $table->qr_token]))
        ->assertSessionHasErrors('items');

    $this->assertDatabaseHas('menu_items', [
        'id' => $item->id,
        'stock_quantity' => 2,
    ]);

    $this->assertDatabaseCount('orders', 0);
});
