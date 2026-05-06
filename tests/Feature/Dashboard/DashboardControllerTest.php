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
    $owner->branches()->delete();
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
        ->get(route('dashboard', ['branch_id' => $branch->id]))
        ->assertSuccessful()
        ->assertInertia(fn (AssertableInertia $page) => $page
            ->component('dashboard')
            ->where('filters.branch_id', $branch->id)
            ->where('filters.show_all_branches', false)
            ->where('selectedBranch.id', $branch->id)
            ->has('branches', 1)
            ->where('metrics.incoming_orders', 2)
            ->where('metrics.incoming_delta_percent', 0)
            ->where('metrics.kitchen_queue', 2)
            ->where('metrics.critical_ready_orders', 1)
            ->where('metrics.active_tables', 1)
            ->where('metrics.total_tables', 2)
            ->where('metrics.gross_today', 22000)
            ->where('metrics.order_sla_percent', 50)
            ->has('overviewTrend', 7)
            ->has('hourlyOrders', 12)
            ->has('channelBreakdown')
            ->has('branchPerformance', 1)
            ->has('liveOrders')
            ->has('statusProgress')
        );
});

test('dashboard can be filtered to all branches or a specific branch', function () {
    /** @var User $owner */
    $owner = User::factory()->create();
    $owner->branches()->delete();
    /** @var Branch $branchA */
    $branchA = Branch::factory()->create([
        'user_id' => $owner->id,
        'name' => 'QRasa Tebet',
    ]);
    /** @var Branch $branchB */
    $branchB = Branch::factory()->create([
        'user_id' => $owner->id,
        'name' => 'QRasa Bintaro',
    ]);

    Order::query()->create([
        'branch_id' => $branchA->id,
        'dining_table_id' => null,
        'order_number' => 'ORD-DASH-FILTER-001',
        'channel' => 'qr',
        'customer_name' => 'A',
        'customer_phone' => '081111111111',
        'notes' => null,
        'status' => OrderStatus::New->value,
        'subtotal' => 25000,
        'tax_amount' => 0,
        'service_amount' => 0,
        'discount_amount' => 0,
        'total_amount' => 25000,
        'placed_at' => now(),
        'paid_at' => null,
    ]);

    Order::query()->create([
        'branch_id' => $branchB->id,
        'dining_table_id' => null,
        'order_number' => 'ORD-DASH-FILTER-002',
        'channel' => 'cashier',
        'customer_name' => 'B',
        'customer_phone' => '082222222222',
        'notes' => null,
        'status' => OrderStatus::New->value,
        'subtotal' => 35000,
        'tax_amount' => 0,
        'service_amount' => 0,
        'discount_amount' => 0,
        'total_amount' => 35000,
        'placed_at' => now(),
        'paid_at' => null,
    ]);

    $this->actingAs($owner)
        ->get(route('dashboard', ['branch_id' => $branchB->id]))
        ->assertSuccessful()
        ->assertInertia(fn (AssertableInertia $page) => $page
            ->component('dashboard')
            ->where('filters.branch_id', $branchB->id)
            ->where('filters.show_all_branches', false)
            ->where('selectedBranch.id', $branchB->id)
            ->where('metrics.incoming_orders', 1)
            ->has('liveOrders', 1)
            ->where('liveOrders.0.branch_name', 'QRasa Bintaro')
        );

    $this->actingAs($owner)
        ->get(route('dashboard', ['branch_id' => 'all']))
        ->assertSuccessful()
        ->assertInertia(fn (AssertableInertia $page) => $page
            ->component('dashboard')
            ->where('filters.branch_id', null)
            ->where('filters.show_all_branches', true)
            ->where('selectedBranch', null)
            ->where('metrics.incoming_orders', 2)
            ->has('branchPerformance', 2)
            ->has('liveOrders', 2)
        );
});

test('dashboard separates money totals when all branches use different currencies', function () {
    /** @var User $owner */
    $owner = User::factory()->create();
    $owner->branches()->delete();

    /** @var Branch $indoBranch */
    $indoBranch = Branch::factory()->create([
        'user_id' => $owner->id,
        'name' => 'Cabang Indo',
        'currency_code' => 'IDR',
    ]);

    /** @var Branch $usBranch */
    $usBranch = Branch::factory()->create([
        'user_id' => $owner->id,
        'name' => 'Cabang Amrik',
        'currency_code' => 'USD',
    ]);

    $today = now();

    $indoPaidOrder = Order::query()->create([
        'branch_id' => $indoBranch->id,
        'dining_table_id' => null,
        'order_number' => 'ORD-DASH-CURRENCY-001',
        'channel' => 'cashier',
        'customer_name' => 'Indo Paid',
        'customer_phone' => '081111111111',
        'notes' => null,
        'status' => OrderStatus::Completed->value,
        'subtotal' => 100000,
        'tax_amount' => 0,
        'service_amount' => 0,
        'discount_amount' => 0,
        'total_amount' => 100000,
        'placed_at' => $today,
        'paid_at' => $today,
    ]);

    Order::query()->create([
        'branch_id' => $indoBranch->id,
        'dining_table_id' => null,
        'order_number' => 'ORD-DASH-CURRENCY-002',
        'channel' => 'qr',
        'customer_name' => 'Indo Unpaid',
        'customer_phone' => '082222222222',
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

    $usPaidOrder = Order::query()->create([
        'branch_id' => $usBranch->id,
        'dining_table_id' => null,
        'order_number' => 'ORD-DASH-CURRENCY-003',
        'channel' => 'cashier',
        'customer_name' => 'US Paid',
        'customer_phone' => '083333333333',
        'notes' => null,
        'status' => OrderStatus::Completed->value,
        'subtotal' => 10,
        'tax_amount' => 0,
        'service_amount' => 0,
        'discount_amount' => 0,
        'total_amount' => 10,
        'placed_at' => $today,
        'paid_at' => $today,
    ]);

    Payment::query()->create([
        'order_id' => $indoPaidOrder->id,
        'method' => 'cash',
        'provider' => null,
        'status' => 'paid',
        'reference' => 'DASH-CURRENCY-IDR',
        'amount' => 100000,
        'paid_at' => $today,
    ]);

    Payment::query()->create([
        'order_id' => $usPaidOrder->id,
        'method' => 'cash',
        'provider' => null,
        'status' => 'paid',
        'reference' => 'DASH-CURRENCY-USD',
        'amount' => 10,
        'paid_at' => $today,
    ]);

    $this->actingAs($owner)
        ->get(route('dashboard', ['branch_id' => 'all']))
        ->assertSuccessful()
        ->assertInertia(fn (AssertableInertia $page) => $page
            ->component('dashboard')
            ->where('filters.branch_id', null)
            ->where('filters.show_all_branches', true)
            ->where('metrics.is_mixed_currency_scope', true)
            ->where('metrics.gross_today', 0)
            ->where('metrics.gross_today_by_currency', [
                ['currency_code' => 'IDR', 'amount' => 100000],
                ['currency_code' => 'USD', 'amount' => 10],
            ])
            ->where('metrics.order_value_today', 0)
            ->where('metrics.order_value_today_by_currency', [
                ['currency_code' => 'IDR', 'amount' => 150000],
                ['currency_code' => 'USD', 'amount' => 10],
            ])
            ->where('metrics.unpaid_order_value_today_by_currency', [
                ['currency_code' => 'IDR', 'amount' => 50000],
            ])
            ->where('overviewTrend.6.gross_revenue', 0)
            ->where('overviewTrend.6.gross_revenue_by_currency', [
                ['currency_code' => 'IDR', 'amount' => 100000],
                ['currency_code' => 'USD', 'amount' => 10],
            ])
            ->where('channelBreakdown.0.channel', 'cashier')
            ->where('channelBreakdown.0.orders_count', 2)
            ->where('channelBreakdown.0.gross_revenue', 0)
            ->where('channelBreakdown.0.gross_revenue_by_currency', [
                ['currency_code' => 'IDR', 'amount' => 100000],
                ['currency_code' => 'USD', 'amount' => 10],
            ])
            ->where('branchPerformance.0.branch_name', 'Cabang Indo')
            ->where('branchPerformance.0.currency_code', 'IDR')
            ->where('branchPerformance.0.orders_count', 2)
        );
});
