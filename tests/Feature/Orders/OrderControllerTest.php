<?php

use App\Enums\OrderStatus;
use App\Models\Branch;
use App\Models\User;

test('orders page cannot mark preparing orders as ready', function () {
    /** @var User $owner */
    $owner = User::factory()->create();
    $owner->branches()->delete();

    /** @var Branch $branch */
    $branch = Branch::factory()->create(['user_id' => $owner->id]);
    $order = createOrder(OrderStatus::Preparing->value, $branch);

    $this->actingAs($owner)
        ->from(route('orders.index', ['branch_id' => $branch->id]))
        ->patch(route('orders.update-status', $order), [
            'status' => OrderStatus::Ready->value,
        ])
        ->assertRedirect(route('orders.index', ['branch_id' => $branch->id]))
        ->assertSessionHasErrors([
            'status' => 'Ready-to-serve status can only be set from the Kitchen Board.',
        ]);

    expect($order->fresh()?->status)->toBe(OrderStatus::Preparing->value);
});

test('kitchen board can mark preparing orders as ready', function () {
    /** @var User $owner */
    $owner = User::factory()->create();
    $owner->branches()->delete();

    /** @var Branch $branch */
    $branch = Branch::factory()->create(['user_id' => $owner->id]);
    $order = createOrder(OrderStatus::Preparing->value, $branch);

    $this->actingAs($owner)
        ->from(route('kitchen.index', ['branch_id' => $branch->id]))
        ->patch(route('kitchen.update-status', $order), [
            'status' => OrderStatus::Ready->value,
        ])
        ->assertRedirect(route('kitchen.index', ['branch_id' => $branch->id]));

    expect($order->fresh()?->status)->toBe(OrderStatus::Ready->value);
});
