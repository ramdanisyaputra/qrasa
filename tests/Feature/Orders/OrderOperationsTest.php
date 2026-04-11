<?php

use App\Enums\OrderStatus;
use App\Enums\TeamRole;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;

uses(RefreshDatabase::class);

test('team members can access orders index', function () {
    /** @var User $user */
    $user = User::factory()->create();

    createOrderForTeam($user->currentTeam);

    $response = $this
        ->actingAs($user)
        ->get(route('orders.index', ['current_team' => $user->currentTeam->slug]));

    $response->assertSuccessful();
});

test('team members can update order status with valid workflow transition', function () {
    /** @var User $owner */
    $owner = User::factory()->create();
    /** @var User $member */
    $member = User::factory()->create();

    $team = $owner->currentTeam;
    $team->members()->attach($member, ['role' => TeamRole::Member->value]);
    $member->switchTeam($team);

    $order = createOrderForTeam($team, OrderStatus::New->value);

    $response = $this
        ->actingAs($member)
        ->patch(route('orders.update-status', [
            'current_team' => $team->slug,
            'order' => $order->id,
        ]), [
            'status' => OrderStatus::Confirmed->value,
        ]);

    $response->assertRedirect();

    $this->assertDatabaseHas('orders', [
        'id' => $order->id,
        'status' => OrderStatus::Confirmed->value,
    ]);

    $this->assertDatabaseHas('order_status_logs', [
        'order_id' => $order->id,
        'from_status' => OrderStatus::New->value,
        'to_status' => OrderStatus::Confirmed->value,
        'changed_by_user_id' => $member->id,
    ]);
});

test('invalid status transitions are rejected', function () {
    /** @var User $user */
    $user = User::factory()->create();

    $order = createOrderForTeam($user->currentTeam, OrderStatus::New->value);

    $response = $this
        ->actingAs($user)
        ->from(route('orders.index', ['current_team' => $user->currentTeam->slug]))
        ->patch(route('orders.update-status', [
            'current_team' => $user->currentTeam->slug,
            'order' => $order->id,
        ]), [
            'status' => OrderStatus::Ready->value,
        ]);

    $response
        ->assertRedirect(route('orders.index', ['current_team' => $user->currentTeam->slug]))
        ->assertSessionHasErrors('status');

    $this->assertDatabaseHas('orders', [
        'id' => $order->id,
        'status' => OrderStatus::New->value,
    ]);
});

test('orders cannot be updated across teams', function () {
    /** @var User $owner */
    $owner = User::factory()->create();
    /** @var User $otherUser */
    $otherUser = User::factory()->create();

    $order = createOrderForTeam($owner->currentTeam, OrderStatus::New->value);

    $response = $this
        ->actingAs($otherUser)
        ->patch(route('orders.update-status', [
            'current_team' => $otherUser->currentTeam->slug,
            'order' => $order->id,
        ]), [
            'status' => OrderStatus::Confirmed->value,
        ]);

    $response->assertNotFound();
});
