<?php

use App\Models\Branch;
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

test('qr order status page receives branch branding', function () {
    $branch = Branch::factory()->create([
        'primary_color' => '#123abc',
        'secondary_color' => '#456def',
        'logo_path' => 'branch-branding/logo.png',
        'receipt_logo_path' => 'branch-branding/receipt.png',
        'guest_language' => 'id',
    ]);
    $order = createOrder('new', $branch);
    $table = $order->diningTable()->firstOrFail();

    $this->get(route('qr-orders.show', [
        'dining_table' => $table->qr_token,
        'order' => $order->public_token,
    ]))
        ->assertSuccessful()
        ->assertInertia(fn (AssertableInertia $page) => $page
            ->component('qr/order-status')
            ->where('branding.primary_color', '#123abc')
            ->where('branding.secondary_color', '#456def')
            ->where('branding.logo_url', '/storage/branch-branding/logo.png')
            ->where('branding.receipt_logo_url', '/storage/branch-branding/receipt.png')
            ->where('branding.guest_language', 'id')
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
