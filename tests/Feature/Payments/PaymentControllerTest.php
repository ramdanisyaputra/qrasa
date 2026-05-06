<?php

use App\Enums\OrderStatus;
use App\Models\Branch;
use App\Models\Order;
use App\Models\Payment;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Inertia\Testing\AssertableInertia;

uses(RefreshDatabase::class);

test('paid cashier order moves from awaiting list to payment history', function () {
    /** @var User $owner */
    $owner = User::factory()->create();
    /** @var Branch $branch */
    $branch = Branch::factory()->create(['user_id' => $owner->id]);

    /** @var Order $order */
    $order = Order::query()->create([
        'branch_id' => $branch->id,
        'dining_table_id' => null,
        'order_number' => 'ORD-TEST-0001',
        'channel' => 'cashier',
        'customer_name' => 'Walk In',
        'customer_phone' => '081234567890',
        'notes' => null,
        'status' => OrderStatus::Confirmed->value,
        'subtotal' => 50000,
        'tax_amount' => 0,
        'service_amount' => 0,
        'discount_amount' => 0,
        'total_amount' => 50000,
        'placed_at' => now(),
        'paid_at' => null,
    ]);

    $this->actingAs($owner)
        ->get(route('payments.index', ['branch_id' => $branch->id]))
        ->assertSuccessful()
        ->assertInertia(fn (AssertableInertia $page) => $page
            ->component('payments/index')
            ->has('ordersAwaitingPayment', 1)
            ->has('paymentHistory', 0)
        );

    $response = $this->actingAs($owner)
        ->withHeader('referer', route('payments.index', ['branch_id' => $branch->id]))
        ->post(route('payments.store'), [
            'order_id' => $order->id,
            'method' => 'cash',
            'status' => 'paid',
            'amount' => 50000,
            'reference' => 'CASH-0001',
        ]);

    $payment = Payment::query()->where('order_id', $order->id)->first();

    expect($payment)->not->toBeNull();

    $response->assertRedirect(route('payments.receipt', $payment));

    $order->refresh();

    expect($order->paid_at)->not->toBeNull();
    expect($order->status)->toBe(OrderStatus::Confirmed->value);

    $this->assertDatabaseHas('payments', [
        'order_id' => $order->id,
        'status' => 'paid',
        'reference' => 'CASH-0001',
    ]);

    expect(Payment::query()->where('order_id', $order->id)->count())->toBe(1);

    $this->actingAs($owner)
        ->get(route('payments.index', ['branch_id' => $branch->id]))
        ->assertSuccessful()
        ->assertInertia(fn (AssertableInertia $page) => $page
            ->component('payments/index')
            ->has('ordersAwaitingPayment', 0)
            ->has('paymentHistory', 1)
            ->where('paymentHistory.0.order_number', 'ORD-TEST-0001')
            ->where('paymentHistory.0.status', 'paid')
            ->where('paymentHistory.0.reference', 'CASH-0001')
        );
});

test('inertia payment submission stays on payment page and flashes receipt url', function () {
    /** @var User $owner */
    $owner = User::factory()->create();
    /** @var Branch $branch */
    $branch = Branch::factory()->create(['user_id' => $owner->id]);

    /** @var Order $order */
    $order = Order::query()->create([
        'branch_id' => $branch->id,
        'dining_table_id' => null,
        'order_number' => 'ORD-TEST-0002',
        'channel' => 'cashier',
        'customer_name' => 'Walk In',
        'customer_phone' => '081234567891',
        'notes' => null,
        'status' => OrderStatus::Confirmed->value,
        'subtotal' => 64000,
        'tax_amount' => 0,
        'service_amount' => 0,
        'discount_amount' => 0,
        'total_amount' => 64000,
        'placed_at' => now(),
        'paid_at' => null,
    ]);

    $response = $this->actingAs($owner)
        ->from(route('payments.index'))
        ->withHeader('X-Inertia', 'true')
        ->post(route('payments.store'), [
            'order_id' => $order->id,
            'method' => 'cash',
            'status' => 'paid',
            'amount' => 64000,
            'reference' => 'CASH-0002',
        ]);

    $payment = Payment::query()->where('order_id', $order->id)->first();

    expect($payment)->not->toBeNull();

    $response
        ->assertRedirect(route('payments.index'))
        ->assertSessionHas('inertia.flash_data.receiptUrl', route('payments.receipt', $payment));
});

test('payment receipt uses branch receipt logo', function () {
    /** @var User $owner */
    $owner = User::factory()->create();
    /** @var Branch $branch */
    $branch = Branch::factory()->create([
        'user_id' => $owner->id,
        'primary_color' => '#123abc',
        'receipt_logo_path' => 'branch-branding/receipt.png',
    ]);
    /** @var Order $order */
    $order = createOrder(OrderStatus::Confirmed->value, $branch);
    /** @var Payment $payment */
    $payment = Payment::query()->create([
        'order_id' => $order->id,
        'method' => 'cash',
        'status' => 'paid',
        'amount' => $order->total_amount,
        'reference' => 'CASH-RECEIPT',
        'paid_at' => now(),
    ]);

    $this->actingAs($owner)
        ->get(route('payments.receipt', $payment))
        ->assertOk()
        ->assertSee('/storage/branch-branding/receipt.png', false)
        ->assertSee('--brand: #123abc', false);
});
