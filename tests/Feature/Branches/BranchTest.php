<?php

use App\Models\Branch;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Inertia\Testing\AssertableInertia;
use Spatie\Permission\Models\Role;

uses(RefreshDatabase::class);

test('users can access branches index', function () {
    $user = User::factory()->create();

    $response = $this
        ->actingAs($user)
        ->get(route('branches.index'));

    $response->assertSuccessful();
});

test('owners can create branches', function () {
    $owner = User::factory()->create();

    $response = $this
        ->actingAs($owner)
        ->post(route('branches.store'), [
            'name' => 'Branch Braga',
            'phone' => '081234567890',
            'address' => 'Jalan Braga No. 88',
            'currency_code' => 'USD',
            'is_active' => true,
        ]);

    $response->assertRedirect(route('branches.index'));

    $this->assertDatabaseHas('branches', [
        'user_id' => $owner->id,
        'name' => 'Branch Braga',
        'currency_code' => 'USD',
    ]);
});

test('owners can update branch currency', function () {
    $owner = User::factory()->create();
    $branch = Branch::factory()->create([
        'user_id' => $owner->id,
        'name' => 'Branch Currency Lama',
        'currency_code' => 'IDR',
    ]);

    $response = $this
        ->actingAs($owner)
        ->patch(route('branches.update', $branch), [
            'name' => 'Branch Currency Baru',
            'phone' => '082222222222',
            'address' => 'Currency address',
            'currency_code' => 'SGD',
            'is_active' => true,
        ]);

    $response->assertRedirect(route('branches.index'));

    $this->assertDatabaseHas('branches', [
        'id' => $branch->id,
        'name' => 'Branch Currency Baru',
        'currency_code' => 'SGD',
    ]);
});

test('owner role cannot see branches owned by another owner', function () {
    Role::firstOrCreate(['name' => 'owner', 'guard_name' => 'web']);

    $owner = User::factory()->create();
    $owner->assignRole('owner');
    $ownedBranch = $owner->branches()->firstOrFail();

    Branch::factory()->create([
        'user_id' => User::factory()->create()->id,
        'name' => 'QRasa Pusat',
    ]);
    Branch::factory()->create([
        'user_id' => User::factory()->create()->id,
        'name' => 'QRasa Selatan',
    ]);

    $this->actingAs($owner)
        ->get(route('branches.index'))
        ->assertOk()
        ->assertInertia(fn (AssertableInertia $page) => $page
            ->component('branches/index')
            ->has('branches', 1)
            ->where('metrics.total', 1)
            ->where('branches.0.name', $ownedBranch->name)
        );
});
