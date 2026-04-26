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
            'is_active' => true,
        ]);

    $response->assertRedirect(route('branches.index'));

    $this->assertDatabaseHas('branches', [
        'user_id' => $owner->id,
        'name' => 'Branch Braga',
    ]);
});

test('global owner can see all branches in index', function () {
    Role::firstOrCreate(['name' => 'owner', 'guard_name' => 'web']);

    $globalOwner = User::factory()->create();
    $globalOwner->assignRole('owner');

    Branch::factory()->create([
        'user_id' => User::factory()->create()->id,
        'name' => 'QRasa Pusat',
    ]);
    Branch::factory()->create([
        'user_id' => User::factory()->create()->id,
        'name' => 'QRasa Selatan',
    ]);

    $totalBranches = Branch::query()->count();

    $this->actingAs($globalOwner)
        ->get(route('branches.index'))
        ->assertOk()
        ->assertInertia(fn (AssertableInertia $page) => $page
            ->component('branches/index')
            ->has('branches', $totalBranches)
            ->where('metrics.total', $totalBranches)
            ->where('branches', fn ($branches) => collect($branches)->pluck('name')->contains('QRasa Pusat')
                && collect($branches)->pluck('name')->contains('QRasa Selatan'))
        );
});
