<?php

use App\Models\PromoVoucher;
use App\Models\Team;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;

uses(RefreshDatabase::class);

test('admin can view promo management page', function () {
    /** @var User $user */
    $user = User::factory()->create();
    $team = $user->currentTeam;

    PromoVoucher::factory(3)->create(['team_id' => $team->id]);

    $response = $this
        ->actingAs($user)
        ->get(route('promos.index', ['current_team' => $team->slug]));

    $response->assertSuccessful();
});

test('admin can create new promo', function () {
    /** @var User $user */
    $user = User::factory()->create();
    $team = $user->currentTeam;

    $response = $this
        ->actingAs($user)
        ->post(route('promos.store', ['current_team' => $team->slug]), [
            'code' => 'PROMO10',
            'name' => '10% Off Nasi Goreng',
            'description' => 'Limited time offer',
            'type' => 'percent',
            'discount_value' => 10,
            'max_discount_amount' => 50000,
            'min_order_amount' => 0,
            'usage_limit' => 100,
            'per_customer_limit' => 1,
            'valid_from' => now()->toDateString(),
            'valid_until' => now()->addMonth()->toDateString(),
            'is_active' => true,
        ]);

    $response->assertRedirect();

    $this->assertDatabaseHas('promo_vouchers', [
        'team_id' => $team->id,
        'code' => 'PROMO10',
        'name' => '10% Off Nasi Goreng',
        'type' => 'percent',
    ]);
});

test('duplicate promo codes rejected within same team', function () {
    /** @var User $user */
    $user = User::factory()->create();
    $team = $user->currentTeam;

    PromoVoucher::factory()->create([
        'team_id' => $team->id,
        'code' => 'PROMO10',
    ]);

    $response = $this
        ->actingAs($user)
        ->from(route('promos.index', ['current_team' => $team->slug]))
        ->post(route('promos.store', ['current_team' => $team->slug]), [
            'code' => 'PROMO10',
            'name' => 'Another Promo',
            'type' => 'nominal',
            'discount_value' => 25000,
            'valid_from' => now()->toDateString(),
            'valid_until' => now()->addMonth()->toDateString(),
        ]);

    $response->assertRedirect(route('promos.index', ['current_team' => $team->slug]));
    $response->assertSessionHasErrors('code');
});

test('admin can update promo', function () {
    /** @var User $user */
    $user = User::factory()->create();
    $team = $user->currentTeam;

    $promo = PromoVoucher::factory()->create([
        'team_id' => $team->id,
        'name' => 'Old Name',
    ]);

    $response = $this
        ->actingAs($user)
        ->patch(route('promos.update', ['current_team' => $team->slug, 'promo' => $promo->id]), [
            'code' => $promo->code,
            'name' => 'Updated Name',
            'type' => $promo->type,
            'discount_value' => $promo->discount_value,
            'valid_from' => $promo->valid_from->toDateString(),
            'valid_until' => $promo->valid_until->toDateString(),
        ]);

    $response->assertRedirect();

    $this->assertDatabaseHas('promo_vouchers', [
        'id' => $promo->id,
        'name' => 'Updated Name',
    ]);
});

test('admin can delete promo', function () {
    /** @var User $user */
    $user = User::factory()->create();
    $team = $user->currentTeam;

    $promo = PromoVoucher::factory()->create(['team_id' => $team->id]);

    $response = $this
        ->actingAs($user)
        ->delete(route('promos.destroy', ['current_team' => $team->slug, 'promo' => $promo->id]));

    $response->assertRedirect();

    $this->assertDatabaseMissing('promo_vouchers', ['id' => $promo->id]);
});

test('promo service validates discount qualification', function () {
    $team = Team::factory()->create();

    $promo = PromoVoucher::factory()->create([
        'team_id' => $team->id,
        'min_order_amount' => 100000,
        'discount_value' => 10,
        'type' => 'percent',
        'max_discount_amount' => 50000,
    ]);

    // Does NOT qualify (below minimum)
    expect($promo->qualifiesForDiscount(50000 * 100))->toBeFalse();

    // Qualifies (meets minimum)
    expect($promo->qualifiesForDiscount(100000 * 100))->toBeTrue();
});

test('cross-tenant access prevented', function () {
    /** @var User $owner */
    $owner = User::factory()->create();
    /** @var User $other */
    $other = User::factory()->create();

    $promo = PromoVoucher::factory()->create(['team_id' => $owner->currentTeam->id]);

    $response = $this
        ->actingAs($other)
        ->patch(route('promos.update', [
            'current_team' => $owner->currentTeam->slug,
            'promo' => $promo->id,
        ]), [
            'code' => 'UPDATED',
            'name' => 'Hacked',
            'type' => 'percent',
            'discount_value' => 50,
            'valid_from' => now()->toDateString(),
            'valid_until' => now()->addMonth()->toDateString(),
        ]);

    // Middleware prevents access to other team route entirely
    $response->assertStatus(403);
});
