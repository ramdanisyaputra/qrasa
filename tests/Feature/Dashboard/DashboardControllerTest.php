<?php

use App\Enums\OrderStatus;
use App\Models\Branch;
use App\Models\DiningTable;
use App\Models\Order;
use App\Models\Payment;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Inertia\Testing\AssertableInertia;

uses(RefreshDatabase::class);

test('dashboard shows real metrics from database', function () {
    /** @var User $owner */
    $owner = User::factory()->create();
    /** @var Branch $branch */
    $branch = Branch::factory()->create(['user_id' => $owner->id]);

    DiningTable::factory()->create([
        'branch_id' => $branch->id,
        'status' => 'occupied',
    ]);

    DiningTable::factory()->create([
        'branch_id' => $branch->id,
        'status' => 'available',
    ]);

    DiningTable::factory()->create([
        'branch_id' => $branch->id,
        'status' => 'maintenance',
    ]);

    $today = now();
    $yesterday = now()->subDay();

    $newOrder = Order::query()->create([
        'branch_id' => $branch->id,
        'dining_table_id' => null,
        'order_number' => 'ORD-DASH-0001',
        'channel' => 'qr',
        'customer_name' => 'Customer 1',
        'customer_phone' => '081111111111',
        'notes' => null,
        'status' => OrderStatus::New->value,
        'subtotal' => 50000,
        'tax_amount' => 0,
        'service_amount' => 0,
        'discount_amount' => 0,
        'total_amount' => 50000,
        'placed_at' => $today,
        'paid_at' => null,
    ]);
    $newOrder->forceFill([
        'created_at' => $today,
        'updated_at' => $today,
    ])->save();

    $confirmedOrder = Order::query()->create([
        'branch_id' => $branch->id,
        'dining_table_id' => null,
        'order_number' => 'ORD-DASH-0002',
        'channel' => 'cashier',
        'customer_name' => 'Customer 2',
        'customer_phone' => '082222222222',
        'notes' => null,
        'status' => OrderStatus::Confirmed->value,
        'subtotal' => 30000,
        'tax_amount' => 0,
        'service_amount' => 0,
        'discount_amount' => 0,
        'total_amount' => 30000,
        'placed_at' => $yesterday,
        'paid_at' => null,
    ]);
    $confirmedOrder->forceFill([
        'created_at' => $yesterday,
        'updated_at' => $yesterday,
    ])->save();

    Order::query()->create([
        'branch_id' => $branch->id,
        'dining_table_id' => null,
        'order_number' => 'ORD-DASH-0003',
        'channel' => 'qr',
        'customer_name' => 'Customer 3',
        'customer_phone' => '083333333333',
        'notes' => null,
        'status' => OrderStatus::Preparing->value,
        'subtotal' => 45000,
        'tax_amount' => 0,
        'service_amount' => 0,
        'discount_amount' => 0,
        'total_amount' => 45000,
        'placed_at' => $today->copy()->subMinutes(30),
        'paid_at' => null,
    ]);

    $readyOrder = Order::query()->create([
        'branch_id' => $branch->id,
        'dining_table_id' => null,
        'order_number' => 'ORD-DASH-0004',
        'channel' => 'qr',
        'customer_name' => 'Customer 4',
        'customer_phone' => '084444444444',
        'notes' => null,
        'status' => OrderStatus::Ready->value,
        'subtotal' => 60000,
        'tax_amount' => 0,
        'service_amount' => 0,
        'discount_amount' => 0,
        'total_amount' => 60000,
        'placed_at' => $today->copy()->subMinutes(20),
        'paid_at' => null,
    ]);

    $completedOnTime = Order::query()->create([
        'branch_id' => $branch->id,
        'dining_table_id' => null,
        'order_number' => 'ORD-DASH-0005',
        'channel' => 'cashier',
        'customer_name' => 'Customer 5',
        'customer_phone' => '085555555555',
        'notes' => null,
        'status' => OrderStatus::Completed->value,
        'subtotal' => 22000,
        'tax_amount' => 0,
        'service_amount' => 0,
        'discount_amount' => 0,
        'total_amount' => 22000,
        'placed_at' => $today->copy()->subMinutes(10),
        'paid_at' => $today,
    ]);
    $completedOnTime->forceFill([
        'updated_at' => $today,
        'created_at' => $today,
    ])->save();

    $completedLate = Order::query()->create([
        'branch_id' => $branch->id,
        'dining_table_id' => null,
        'order_number' => 'ORD-DASH-0006',
        'channel' => 'cashier',
        'customer_name' => 'Customer 6',
        'customer_phone' => '086666666666',
        'notes' => null,
        'status' => OrderStatus::Completed->value,
        'subtotal' => 18000,
        'tax_amount' => 0,
        'service_amount' => 0,
        'discount_amount' => 0,
        'total_amount' => 18000,
        'placed_at' => $today->copy()->subMinutes(20),
        'paid_at' => null,
    ]);
    $completedLate->forceFill([
        'updated_at' => $today,
        'created_at' => $today,
    ])->save();

    Payment::query()->create([
        'order_id' => $completedOnTime->id,
        'method' => 'cash',
        'provider' => null,
        'status' => 'paid',
        'reference' => 'DASH-PAY-0001',
        'amount' => 22000,
        'paid_at' => $today,
    ]);

    $this->actingAs($owner)
        ->get(route('dashboard'))
        ->assertSuccessful()
        ->assertInertia(fn (AssertableInertia $page) => $page
            ->component('dashboard')
            ->where('metrics.incoming_orders', 2)
            ->where('metrics.incoming_delta_percent', 0)
            ->where('metrics.kitchen_queue', 2)
            ->where('metrics.critical_ready_orders', 1)
            ->where('metrics.active_tables', 1)
            ->where('metrics.total_tables', 2)
            ->where('metrics.gross_today', 22000)
            ->where('metrics.order_sla_percent', 50)
            ->has('liveOrders')
            ->has('statusProgress')
        );
});
