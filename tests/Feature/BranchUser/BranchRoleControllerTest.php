<?php

use App\Models\Branch;
use App\Models\User;
use Spatie\Permission\Models\Permission;
use Spatie\Permission\Models\Role;

beforeEach(function () {
    $this->owner = User::factory()->create();
    $this->nonOwner = User::factory()->create();

    $this->branch = Branch::factory()->create(['user_id' => $this->owner->id]);

    Permission::firstOrCreate(['name' => 'view-reports', 'guard_name' => 'web']);
    Permission::firstOrCreate(['name' => 'manage-menu', 'guard_name' => 'web']);
});

test('owner can create branch role with permissions', function () {
    $permissions = Permission::whereIn('name', ['view-reports', 'manage-menu'])->pluck('id')->toArray();

    $this->actingAs($this->owner)
        ->post(route('branch-roles.store', $this->branch), [
            'name' => 'supervisor',
            'description' => 'Supervisor role',
            'permission_ids' => $permissions,
        ])
        ->assertRedirect();

    $role = $this->branch->roles()->where('name', 'supervisor')->first();

    expect($role)->not->toBeNull();
    expect($role?->permissions->pluck('name')->toArray())
        ->toContain('view-reports', 'manage-menu');
});

test('global owner can create branch role for any branch', function () {
    Role::firstOrCreate(['name' => 'owner', 'guard_name' => 'web']);

    $globalOwner = User::factory()->create();
    $globalOwner->assignRole('owner');

    $foreignBranch = Branch::factory()->create([
        'user_id' => User::factory()->create()->id,
    ]);

    $permissions = Permission::whereIn('name', ['view-reports', 'manage-menu'])->pluck('id')->toArray();

    $this->actingAs($globalOwner)
        ->post(route('branch-roles.store', $foreignBranch), [
            'name' => 'supervisor',
            'description' => 'Supervisor role',
            'permission_ids' => $permissions,
        ])
        ->assertRedirect();

    $role = $foreignBranch->roles()->where('name', 'supervisor')->first();

    expect($role)->not->toBeNull();
});

test('non-owner cannot create branch role', function () {
    $permission = Permission::where('name', 'view-reports')->firstOrFail();

    $this->actingAs($this->nonOwner)
        ->post(route('branch-roles.store', $this->branch), [
            'name' => 'supervisor',
            'description' => 'Supervisor role',
            'permission_ids' => [$permission->id],
        ])
        ->assertForbidden();
});

test('owner can update branch role and permissions', function () {
    $role = $this->branch->roles()->create([
        'name' => 'cashier',
        'description' => 'Cashier role',
    ]);

    $permission = Permission::where('name', 'manage-menu')->firstOrFail();

    $this->actingAs($this->owner)
        ->patch(route('branch-roles.update', [$this->branch, $role]), [
            'name' => 'senior-cashier',
            'description' => 'Updated cashier role',
            'permission_ids' => [$permission->id],
        ])
        ->assertRedirect();

    $role->refresh();

    expect($role->name)->toBe('senior-cashier');
    expect($role->permissions->pluck('name')->toArray())
        ->toContain('manage-menu');
});

test('owner can delete branch role', function () {
    $role = $this->branch->roles()->create([
        'name' => 'temporary-role',
        'description' => null,
    ]);

    $this->actingAs($this->owner)
        ->delete(route('branch-roles.destroy', [$this->branch, $role]))
        ->assertRedirect();

    expect($this->branch->roles()->where('id', $role->id)->exists())->toBeFalse();
});
