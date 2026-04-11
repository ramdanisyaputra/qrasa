<?php

use App\Enums\OrderStatus;
use App\Enums\TeamRole;
use App\Models\Branch;
use App\Models\DiningTable;
use App\Models\Order;
use App\Models\OrderStatusLog;
use App\Models\Payment;
use App\Models\Team;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;

uses(RefreshDatabase::class);

function createUnpaidOrderForTeam(Team $team): Order
{
    $branch = Branch::factory()->create([
        'team_id' => $team->id,
    ]);

    $table = DiningTable::factory()->create([
        'branch_id' => $branch->id,
        'status' => 'occupied',
    ]);

    $order = Order::query()->create([
        'team_id' => $team->id,
        'branch_id' => $branch->id,
        'dining_table_id' => $table->id,
        'order_number' => 'ORD-'.now()->format('Ymd').'-1001',
        'channel' => 'qr',
        'customer_name' => 'Guest',
        'notes' => null,
        'status' => OrderStatus::Served->value,
        'subtotal' => 60000,
        'tax_amount' => 0,
        'service_amount' => 0,
        'discount_amount' => 0,
        'total_amount' => 60000,
        'placed_at' => now(),
    ]);

    OrderStatusLog::query()->create([
        'order_id' => $order->id,
        'from_status' => OrderStatus::Ready->value,
        'to_status' => OrderStatus::Served->value,
        'changed_by_user_id' => null,
        'changed_at' => now(),
    ]);

    return $order->refresh();
}

test('team members can access payments index', function () {
    /** @var User $user */
    $user = User::factory()->create();

    createUnpaidOrderForTeam($user->currentTeam);

    $response = $this
        ->actingAs($user)
        ->get(route('payments.index', ['current_team' => $user->currentTeam->slug]));

    $response->assertSuccessful();
});

test('team members can record paid payments and close order', function () {
    /** @var User $owner */
    $owner = User::factory()->create();
    /** @var User $member */
    $member = User::factory()->create();

    $team = $owner->currentTeam;
    $team->members()->attach($member, ['role' => TeamRole::Member->value]);
    $member->switchTeam($team);

    $order = createUnpaidOrderForTeam($team);

    $response = $this
        ->actingAs($member)
        ->post(route('payments.store', ['current_team' => $team->slug]), [
            'order_id' => $order->id,
            'method' => 'cash',
            'status' => 'paid',
            'amount' => 60000,
            'reference' => 'CASH-001',
        ]);

    $response->assertRedirect();

    $this->assertDatabaseHas('payments', [
        'team_id' => $team->id,
        'order_id' => $order->id,
        'status' => 'paid',
        'method' => 'cash',
        'amount' => 60000,
    ]);

    $this->assertDatabaseHas('orders', [
        'id' => $order->id,
        'status' => OrderStatus::Completed->value,
    ]);

    $this->assertDatabaseHas('order_status_logs', [
        'order_id' => $order->id,
        'from_status' => OrderStatus::Served->value,
        'to_status' => OrderStatus::Completed->value,
        'changed_by_user_id' => $member->id,
    ]);

    $this->assertDatabaseHas('dining_tables', [
        'id' => $order->dining_table_id,
        'status' => 'available',
    ]);
});

test('pending payments do not complete order', function () {
    /** @var User $user */
    $user = User::factory()->create();

    $order = createUnpaidOrderForTeam($user->currentTeam);

    $response = $this
        ->actingAs($user)
        ->post(route('payments.store', ['current_team' => $user->currentTeam->slug]), [
            'order_id' => $order->id,
            'method' => 'qris',
            'provider' => 'GatewayX',
            'status' => 'pending',
            'amount' => 60000,
            'reference' => 'GW-001',
        ]);

    $response->assertRedirect();

    $this->assertDatabaseHas('payments', [
        'team_id' => $user->currentTeam->id,
        'order_id' => $order->id,
        'status' => 'pending',
    ]);

    $this->assertDatabaseHas('orders', [
        'id' => $order->id,
        'status' => OrderStatus::Served->value,
    ]);
});

test('payments cannot be recorded across teams', function () {
    /** @var User $owner */
    $owner = User::factory()->create();
    /** @var User $intruder */
    $intruder = User::factory()->create();

    $order = createUnpaidOrderForTeam($owner->currentTeam);

    $response = $this
        ->actingAs($intruder)
        ->post(route('payments.store', ['current_team' => $intruder->currentTeam->slug]), [
            'order_id' => $order->id,
            'method' => 'cash',
            'status' => 'paid',
            'amount' => 60000,
        ]);

    $response->assertSessionHasErrors('order_id');

    expect(Payment::query()->count())->toBe(0);
});
