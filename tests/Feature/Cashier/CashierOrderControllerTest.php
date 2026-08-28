<?php

use App\Enums\OrderSource;
use App\Enums\OrderStatus;
use App\Models\Branch;
use App\Models\DiningTable;
use App\Models\MenuCategory;
use App\Models\MenuItem;
use App\Models\Order;
use App\Models\Payment;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Inertia\Testing\AssertableInertia;

uses(RefreshDatabase::class);

test('owner can open cashier order page', function () {
    /** @var User $owner */
    $owner = User::factory()->create();
    /** @var Branch $branch */
    $branch = Branch::factory()->create(['user_id' => $owner->id]);

    $this->actingAs($owner)
        ->get(route('cashier-orders.index', ['branch_id' => $branch->id]))
        ->assertSuccessful()
        ->assertInertia(fn (AssertableInertia $page) => $page
            ->component('cashier-orders/index')
            ->has('branches')
            ->has('menuItems')
            ->has('tables')
            ->has('orderSourceOptions', 4)
            ->has('paymentMethodOptions')
            ->where('canRecordPayments', true)
        );
});

test('cashier order page resolves menu item image url correctly without double prefixing', function () {
    /** @var User $owner */
    $owner = User::factory()->create();
    /** @var Branch $branch */
    $branch = Branch::factory()->create(['user_id' => $owner->id]);
    /** @var MenuCategory $category */
    $category = MenuCategory::factory()->create(['branch_id' => $branch->id]);

    MenuItem::factory()->create([
        'branch_id' => $branch->id,
        'menu_category_id' => $category->id,
        'name' => 'Nasi Goreng',
        'image_url' => 'storage/menu-items/nasi-goreng.jpg',
        'is_available' => true,
    ]);

    MenuItem::factory()->create([
        'branch_id' => $branch->id,
        'menu_category_id' => $category->id,
        'name' => 'Es Teh',
        'image_url' => 'https://cdn.example.com/es-teh.jpg',
        'is_available' => true,
    ]);

    $this->actingAs($owner)
        ->get(route('cashier-orders.index', ['branch_id' => $branch->id]))
        ->assertSuccessful()
        ->assertInertia(fn (AssertableInertia $page) => $page
            ->component('cashier-orders/index')
            ->where('menuItems.0.image_url', 'https://cdn.example.com/es-teh.jpg')
            ->where('menuItems.1.image_url', '/storage/menu-items/nasi-goreng.jpg')
        );
});

test('owner can create cashier order without qr scan', function () {
    /** @var User $owner */
    $owner = User::factory()->create();
    /** @var Branch $branch */
    $branch = Branch::factory()->create(['user_id' => $owner->id]);
    /** @var MenuCategory $category */
    $category = MenuCategory::factory()->create([
        'branch_id' => $branch->id,
    ]);
    /** @var MenuItem $menuItem */
    $menuItem = MenuItem::factory()->create([
        'branch_id' => $branch->id,
        'menu_category_id' => $category->id,
        'price' => 25000,
        'track_inventory' => true,
        'stock_quantity' => 5,
        'is_available' => true,
    ]);
    /** @var DiningTable $table */
    $table = DiningTable::factory()->create([
        'branch_id' => $branch->id,
        'status' => 'available',
    ]);

    $this->actingAs($owner)
        ->post(route('cashier-orders.store'), [
            'branch_id' => $branch->id,
            'dining_table_id' => $table->id,
            'customer_name' => 'Andi',
            'customer_phone' => '08123456789',
            'notes' => 'Tanpa sambal',
            'items' => [
                [
                    'menu_item_id' => $menuItem->id,
                    'quantity' => 2,
                    'notes' => 'No bawang',
                ],
            ],
        ])
        ->assertRedirect(route('cashier-orders.index', ['branch' => $branch->slug]));

    $order = Order::query()->where('branch_id', $branch->id)->first();

    expect($order)->not->toBeNull();
    expect($order?->channel)->toBe('cashier');
    expect($order?->order_source?->value)->toBe(OrderSource::Manual->value);
    expect($order?->status)->toBe(OrderStatus::Confirmed->value);

    $this->assertDatabaseHas('order_items', [
        'order_id' => $order?->id,
        'menu_item_id' => $menuItem->id,
        'quantity' => 2,
    ]);

    expect($table->fresh()?->status)->toBe('occupied');
    expect((int) ($menuItem->fresh()?->stock_quantity ?? 0))->toBe(3);
});

test('owner can create cashier order and record full payment directly', function () {
    /** @var User $owner */
    $owner = User::factory()->create();
    /** @var Branch $branch */
    $branch = Branch::factory()->create(['user_id' => $owner->id]);
    /** @var MenuCategory $category */
    $category = MenuCategory::factory()->create([
        'branch_id' => $branch->id,
    ]);
    /** @var MenuItem $menuItem */
    $menuItem = MenuItem::factory()->create([
        'branch_id' => $branch->id,
        'menu_category_id' => $category->id,
        'price' => 45000,
        'track_inventory' => true,
        'stock_quantity' => 4,
        'is_available' => true,
    ]);
    /** @var DiningTable $table */
    $table = DiningTable::factory()->create([
        'branch_id' => $branch->id,
        'status' => 'available',
    ]);

    $response = $this->actingAs($owner)
        ->post(route('cashier-orders.store'), [
            'branch_id' => $branch->id,
            'checkout_action' => 'pay_print',
            'payment_method' => 'cash',
            'payment_reference' => 'CASH-001',
            'dining_table_id' => $table->id,
            'items' => [
                [
                    'menu_item_id' => $menuItem->id,
                    'quantity' => 2,
                ],
            ],
        ]);

    /** @var Order $order */
    $order = Order::query()->where('branch_id', $branch->id)->firstOrFail();
    /** @var Payment $payment */
    $payment = Payment::query()->where('order_id', $order->id)->firstOrFail();

    $response
        ->assertRedirect(route('cashier-orders.index', ['branch' => $branch->slug]))
        ->assertSessionHas('inertia.flash_data.receiptUrl', route('payments.receipt', $payment));

    expect($order->fresh()?->status)->toBe(OrderStatus::Confirmed->value)
        ->and($order->fresh()?->paid_at)->not->toBeNull()
        ->and((float) $payment->amount)->toBe((float) $order->fresh()?->total_amount)
        ->and($payment->status)->toBe('paid')
        ->and($payment->method)->toBe('cash')
        ->and($payment->reference)->toBe('CASH-001');

    expect($table->fresh()?->status)->toBe('occupied');
    expect((int) ($menuItem->fresh()?->stock_quantity ?? 0))->toBe(2);

    $this->actingAs($owner)
        ->get(route('kitchen.index', ['branch_id' => $branch->id]))
        ->assertSuccessful()
        ->assertInertia(fn (AssertableInertia $page) => $page
            ->component('kitchen/index')
            ->where('metrics.incoming_count', 1)
            ->where('sections.incoming.orders.0.id', $order->id)
            ->where('sections.incoming.orders.0.status', OrderStatus::Confirmed->value)
        );
});

test('cashier marketplace order stores source and clears dining table automatically', function () {
    /** @var User $owner */
    $owner = User::factory()->create();
    /** @var Branch $branch */
    $branch = Branch::factory()->create(['user_id' => $owner->id]);
    /** @var MenuCategory $category */
    $category = MenuCategory::factory()->create([
        'branch_id' => $branch->id,
    ]);
    /** @var MenuItem $menuItem */
    $menuItem = MenuItem::factory()->create([
        'branch_id' => $branch->id,
        'menu_category_id' => $category->id,
        'price' => 32000,
        'track_inventory' => false,
        'is_available' => true,
    ]);
    /** @var DiningTable $table */
    $table = DiningTable::factory()->create([
        'branch_id' => $branch->id,
        'status' => 'available',
    ]);

    $this->actingAs($owner)
        ->post(route('cashier-orders.store'), [
            'branch_id' => $branch->id,
            'order_source' => OrderSource::Gojek->value,
            'dining_table_id' => $table->id,
            'customer_name' => 'Akun Gojek',
            'items' => [
                [
                    'menu_item_id' => $menuItem->id,
                    'quantity' => 1,
                ],
            ],
        ])
        ->assertRedirect(route('cashier-orders.index', ['branch' => $branch->slug]));

    /** @var Order $order */
    $order = Order::query()->latest('id')->firstOrFail();

    expect($order->order_source?->value)->toBe(OrderSource::Gojek->value)
        ->and($order->dining_table_id)->toBeNull();

    expect($table->fresh()?->status)->toBe('available');
});

test('take away order stores source without using dining table', function () {
    /** @var User $owner */
    $owner = User::factory()->create();
    /** @var Branch $branch */
    $branch = Branch::factory()->create(['user_id' => $owner->id]);
    /** @var MenuCategory $category */
    $category = MenuCategory::factory()->create([
        'branch_id' => $branch->id,
    ]);
    /** @var MenuItem $menuItem */
    $menuItem = MenuItem::factory()->create([
        'branch_id' => $branch->id,
        'menu_category_id' => $category->id,
        'price' => 18000,
        'track_inventory' => false,
        'is_available' => true,
    ]);
    /** @var DiningTable $table */
    $table = DiningTable::factory()->create([
        'branch_id' => $branch->id,
        'status' => 'available',
    ]);

    $this->actingAs($owner)
        ->post(route('cashier-orders.store'), [
            'branch_id' => $branch->id,
            'order_source' => OrderSource::TakeAway->value,
            'dining_table_id' => $table->id,
            'customer_name' => 'Bawa Pulang',
            'items' => [
                [
                    'menu_item_id' => $menuItem->id,
                    'quantity' => 1,
                ],
            ],
        ])
        ->assertRedirect(route('cashier-orders.index', ['branch' => $branch->slug]));

    /** @var Order $order */
    $order = Order::query()->latest('id')->firstOrFail();

    expect($order->order_source?->value)->toBe(OrderSource::TakeAway->value)
        ->and($order->dining_table_id)->toBeNull();

    expect($table->fresh()?->status)->toBe('available');
});

test('manual dine in order requires dining table selection', function () {
    /** @var User $owner */
    $owner = User::factory()->create();
    /** @var Branch $branch */
    $branch = Branch::factory()->create(['user_id' => $owner->id]);
    /** @var MenuCategory $category */
    $category = MenuCategory::factory()->create([
        'branch_id' => $branch->id,
    ]);
    /** @var MenuItem $menuItem */
    $menuItem = MenuItem::factory()->create([
        'branch_id' => $branch->id,
        'menu_category_id' => $category->id,
        'is_available' => true,
    ]);

    $this->actingAs($owner)
        ->from(route('cashier-orders.index', ['branch_id' => $branch->id]))
        ->post(route('cashier-orders.store'), [
            'branch_id' => $branch->id,
            'order_source' => OrderSource::Manual->value,
            'items' => [
                [
                    'menu_item_id' => $menuItem->id,
                    'quantity' => 1,
                ],
            ],
        ])
        ->assertRedirect(route('cashier-orders.index', ['branch_id' => $branch->id]))
        ->assertSessionHasErrors([
            'dining_table_id' => 'Choose a customer table for dine-in orders.',
        ]);

    expect(Order::query()->count())->toBe(0);
});

test('cashier order increments navbar order notification count', function () {
    /** @var User $owner */
    $owner = User::factory()->create();
    /** @var Branch $branch */
    $branch = Branch::factory()->create(['user_id' => $owner->id]);
    /** @var MenuCategory $category */
    $category = MenuCategory::factory()->create([
        'branch_id' => $branch->id,
    ]);
    /** @var MenuItem $menuItem */
    $menuItem = MenuItem::factory()->create([
        'branch_id' => $branch->id,
        'menu_category_id' => $category->id,
        'is_available' => true,
    ]);

    $this->actingAs($owner)
        ->get(route('orders.index'))
        ->assertSuccessful()
        ->assertInertia(fn (AssertableInertia $page) => $page
            ->where('auth.notifications.newQrOrdersCount', 0)
        );

    $this->actingAs($owner)
        ->post(route('cashier-orders.store'), [
            'branch_id' => $branch->id,
            'order_source' => OrderSource::TakeAway->value,
            'items' => [
                [
                    'menu_item_id' => $menuItem->id,
                    'quantity' => 1,
                ],
            ],
        ])
        ->assertRedirect(route('cashier-orders.index', ['branch' => $branch->slug]));

    $this->actingAs($owner)
        ->get(route('orders.index'))
        ->assertSuccessful()
        ->assertInertia(fn (AssertableInertia $page) => $page
            ->where('auth.notifications.newQrOrdersCount', 1)
        );
});

test('user without branch order permission cannot create cashier order', function () {
    /** @var User $owner */
    $owner = User::factory()->create();
    /** @var User $otherUser */
    $otherUser = User::factory()->create();
    /** @var Branch $branch */
    $branch = Branch::factory()->create(['user_id' => $owner->id]);
    /** @var MenuCategory $category */
    $category = MenuCategory::factory()->create([
        'branch_id' => $branch->id,
    ]);
    /** @var MenuItem $menuItem */
    $menuItem = MenuItem::factory()->create([
        'branch_id' => $branch->id,
        'menu_category_id' => $category->id,
        'is_available' => true,
    ]);

    $this->actingAs($otherUser)
        ->post(route('cashier-orders.store'), [
            'branch_id' => $branch->id,
            'items' => [
                [
                    'menu_item_id' => $menuItem->id,
                    'quantity' => 1,
                ],
            ],
        ])
        ->assertForbidden();
});
