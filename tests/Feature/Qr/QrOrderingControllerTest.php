<?php

use Illuminate\Foundation\Testing\RefreshDatabase;
use Inertia\Testing\AssertableInertia;

uses(RefreshDatabase::class);

test('qr order status page uses public token in route binding', function () {
    $order = createOrder('new');
    $order->forceFill([
        'tax_amount' => 3500,
        'service_amount' => 1500,
        'total_amount' => 55000,
    ])->save();
    $table = $order->diningTable()->firstOrFail();

    $this->get(route('qr-orders.show', [
        'dining_table' => $table->qr_token,
        'order' => $order->public_token,
    ]))
        ->assertSuccessful()
        ->assertInertia(fn (AssertableInertia $page) => $page
            ->component('qr/order-status')
            ->where('order.public_token', $order->public_token)
            ->where('order.tax_amount', 3500)
            ->where('order.service_amount', 1500)
        );
});

test('qr order status page can not be accessed using numeric order id in url', function () {
    $order = createOrder('new');
    $table = $order->diningTable()->firstOrFail();

    $this->get(route('qr-orders.show', [
        'dining_table' => $table->qr_token,
        'order' => $order->id,
    ]))->assertNotFound();
});
