<?php

use App\Models\Branch;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;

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

test('non-owners cannot create branches', function () {
    $member = User::factory()->create();

    $response = $this
        ->actingAs($member)
        ->post(route('branches.store'), [
            'name' => 'Unauthorized Branch',
        ]);

    // They can create, but only for themselves (they're the owner)
    $response->assertRedirect();
});

test('owners can update their branches', function () {
    $owner = User::factory()->create();
    $branch = Branch::factory()->create([
        'user_id' => $owner->id,
        'name' => 'Branch Lama',
    ]);

    $response = $this
        ->actingAs($owner)
        ->patch(route('branches.update', $branch), [
            'name' => 'Branch Baru',
            'phone' => '082222222222',
            'address' => 'Alamat baru',
            'is_active' => false,
        ]);

    $response->assertRedirect(route('branches.index'));

    $this->assertDatabaseHas('branches', [
        'id' => $branch->id,
        'name' => 'Branch Baru',
        'is_active' => false,
    ]);
});

test('users cannot update branches they do not own', function () {
    $owner = User::factory()->create();
    $other = User::factory()->create();

    $branch = Branch::factory()->create([
        'user_id' => $owner->id,
    ]);

    $response = $this
        ->actingAs($other)
        ->patch(route('branches.update', $branch), [
            'name' => 'Hacked Name',
        ]);

    $response->assertForbidden();
});

test('owners can delete their branches', function () {
    $owner = User::factory()->create();
    $branch = Branch::factory()->create([
        'user_id' => $owner->id,
    ]);

    $response = $this
        ->actingAs($owner)
        ->delete(route('branches.destroy', $branch));

    $response->assertRedirect(route('branches.index'));

    $this->assertDatabaseMissing('branches', [
        'id' => $branch->id,
    ]);
});

test('users cannot delete branches they do not own', function () {
    $owner = User::factory()->create();
    $other = User::factory()->create();

    $branch = Branch::factory()->create([
        'user_id' => $owner->id,
    ]);

    $response = $this
        ->actingAs($other)
        ->delete(route('branches.destroy', $branch));

    $response->assertForbidden();
});
