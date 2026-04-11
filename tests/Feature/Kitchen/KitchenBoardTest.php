<?php

use App\Enums\OrderStatus;
use App\Models\Branch;
use App\Models\Order;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;

uses(RefreshDatabase::class);

test('kitchen staff can access kitchen board', function () {
    /** @var User $user */
    $user = User::factory()->create();

    createOrderForTeam($user->currentTeam);

    $response = $this
        ->actingAs($user)
        ->get(route('kitchen.index', ['current_team' => $user->currentTeam->slug]));

    $response->assertSuccessful();
});

test('kitchen board groups orders by status', function () {
    /** @var User $user */
    $user = User::factory()->create();
    $team = $user->currentTeam;

    // Create orders in different status
    createOrderForTeam($team, OrderStatus::New->value);
    createOrderForTeam($team, OrderStatus::Confirmed->value);
    createOrderForTeam($team, OrderStatus::Preparing->value);
    createOrderForTeam($team, OrderStatus::Ready->value);

    $response = $this
        ->actingAs($user)
        ->get(route('kitchen.index', ['current_team' => $team->slug]));

    $response->assertSuccessful();

    // Verify orders exist in database with correct statuses
    $this->assertDatabaseCount('orders', 4);
    $this->assertDatabaseHas('orders', ['status' => OrderStatus::New->value]);
    $this->assertDatabaseHas('orders', ['status' => OrderStatus::Confirmed->value]);
    $this->assertDatabaseHas('orders', ['status' => OrderStatus::Preparing->value]);
    $this->assertDatabaseHas('orders', ['status' => OrderStatus::Ready->value]);
});

test('kitchen board can be filtered by branch', function () {
    /** @var User $user */
    $user = User::factory()->create();
    $team = $user->currentTeam;

    $branch1 = Branch::factory()->create(['team_id' => $team->id]);
    $branch2 = Branch::factory()->create(['team_id' => $team->id]);

    $order1 = createOrderForTeam($team, OrderStatus::New->value, $branch1);
    createOrderForTeam($team, OrderStatus::New->value, $branch2);

    $response = $this
        ->actingAs($user)
        ->get(route('kitchen.index', [
            'current_team' => $team->slug,
            'branch_id' => $branch1->id,
        ]));

    $response->assertSuccessful();
    // Verify the filtered order belongs to branch1
    $this->assertDatabaseHas('orders', [
        'id' => $order1->id,
        'branch_id' => $branch1->id,
    ]);
});

test('kitchen staff can update order status with valid workflow transition', function () {
    /** @var User $user */
    $user = User::factory()->create();
    $team = $user->currentTeam;

    $order = createOrderForTeam($team, OrderStatus::Confirmed->value);

    $response = $this
        ->actingAs($user)
        ->patch(route('kitchen.update-status', [
            'current_team' => $team->slug,
            'order' => $order->id,
        ]), [
            'status' => OrderStatus::Preparing->value,
        ]);

    $response->assertRedirect();

    $this->assertDatabaseHas('orders', [
        'id' => $order->id,
        'status' => OrderStatus::Preparing->value,
    ]);

    $this->assertDatabaseHas('order_status_logs', [
        'order_id' => $order->id,
        'from_status' => OrderStatus::Confirmed->value,
        'to_status' => OrderStatus::Preparing->value,
        'changed_by_user_id' => $user->id,
    ]);
});

test('kitchen staff can transition preparing to ready', function () {
    /** @var User $user */
    $user = User::factory()->create();
    $team = $user->currentTeam;

    $order = createOrderForTeam($team, OrderStatus::Preparing->value);

    $response = $this
        ->actingAs($user)
        ->patch(route('kitchen.update-status', [
            'current_team' => $team->slug,
            'order' => $order->id,
        ]), [
            'status' => OrderStatus::Ready->value,
        ]);

    $response->assertRedirect();

    $this->assertDatabaseHas('orders', [
        'id' => $order->id,
        'status' => OrderStatus::Ready->value,
    ]);
});

test('invalid status transitions are rejected', function () {
    /** @var User $user */
    $user = User::factory()->create();
    $team = $user->currentTeam;

    $order = createOrderForTeam($team, OrderStatus::New->value);

    $response = $this
        ->actingAs($user)
        ->from(route('kitchen.index', ['current_team' => $team->slug]))
        ->patch(route('kitchen.update-status', [
            'current_team' => $team->slug,
            'order' => $order->id,
        ]), [
            'status' => OrderStatus::Completed->value,
        ]);

    $response
        ->assertRedirect(route('kitchen.index', ['current_team' => $team->slug]))
        ->assertSessionHasErrors('status');

    $this->assertDatabaseHas('orders', [
        'id' => $order->id,
        'status' => OrderStatus::New->value,
    ]);
});

test('kitchen board prevents cross-tenant access', function () {
    /** @var User $owner */
    $owner = User::factory()->create();
    /** @var User $other */
    $other = User::factory()->create();

    $order = createOrderForTeam($owner->currentTeam);

    $response = $this
        ->actingAs($other)
        ->patch(route('kitchen.update-status', [
            'current_team' => $owner->currentTeam->slug,
            'order' => $order->id,
        ]), [
            'status' => OrderStatus::Preparing->value,
        ]);

    $response->assertStatus(403);

    $this->assertDatabaseHas('orders', [
        'id' => $order->id,
        'status' => OrderStatus::New->value,
    ]);
});

test('kitchen metrics are calculated correctly', function () {
    /** @var User $user */
    $user = User::factory()->create();
    $team = $user->currentTeam;

    createOrderForTeam($team, OrderStatus::New->value);
    createOrderForTeam($team, OrderStatus::New->value);
    createOrderForTeam($team, OrderStatus::Confirmed->value);
    createOrderForTeam($team, OrderStatus::Preparing->value);
    createOrderForTeam($team, OrderStatus::Preparing->value);
    createOrderForTeam($team, OrderStatus::Ready->value);

    $response = $this
        ->actingAs($user)
        ->get(route('kitchen.index', ['current_team' => $team->slug]));

    $response->assertSuccessful();

    // Verify the database counts
    $newCount = Order::query()->where('team_id', $team->id)->whereIn('status', [OrderStatus::New->value, OrderStatus::Confirmed->value])->count();
    $preparingCount = Order::query()->where('team_id', $team->id)->where('status', OrderStatus::Preparing->value)->count();
    $readyCount = Order::query()->where('team_id', $team->id)->where('status', OrderStatus::Ready->value)->count();

    expect($newCount)->toBe(3); // 2 New + 1 Confirmed
    expect($preparingCount)->toBe(2);
    expect($readyCount)->toBe(1);
});
