<?php

use App\Models\Branch;
use App\Models\BranchMembership;
use App\Models\User;
use Spatie\Permission\Models\Permission;

beforeEach(function () {
    $this->owner = User::factory()->create();
    $this->member = User::factory()->create();
    $this->nonMember = User::factory()->create();

    $this->branch = Branch::factory()->create(['user_id' => $this->owner->id]);

    Permission::firstOrCreate(['name' => 'view-reports', 'guard_name' => 'web']);
    Permission::firstOrCreate(['name' => 'manage-menu', 'guard_name' => 'web']);

    $this->managerRole = $this->branch->roles()->create([
        'name' => 'manager',
        'description' => 'Manager role',
    ]);

    $permissions = Permission::whereIn('name', ['view-reports'])->pluck('id')->toArray();
    $this->managerRole->permissions()->sync($permissions);
});

test('owner can view branch users', function () {
    $this->actingAs($this->owner)
        ->get(route('branch-users.index', $this->branch))
        ->assertOk()
        ->assertInertia(fn ($page) => $page
            ->component('branch-users/index')
            ->has('branch')
            ->has('users')
            ->has('branch_roles')
            ->has('available_roles')
            ->has('available_permissions')
        );
});

test('non-owner cannot view branch users', function () {
    $this->actingAs($this->nonMember)
        ->get(route('branch-users.index', $this->branch))
        ->assertForbidden();
});

test('owner can add user to branch with role and additional permissions', function () {
    $newUser = User::factory()->create();
    $manageMenu = Permission::where('name', 'manage-menu')->firstOrFail();

    $this->actingAs($this->owner)
        ->post(route('branch-users.store', $this->branch), [
            'user_id' => $newUser->id,
            'branch_role_id' => $this->managerRole->id,
            'additional_permissions' => [$manageMenu->id],
        ])
        ->assertRedirect();

    $membership = BranchMembership::query()
        ->where('branch_id', $this->branch->id)
        ->where('user_id', $newUser->id)
        ->first();

    expect($membership)->not->toBeNull();
    expect($membership?->branch_role_id)->toBe($this->managerRole->id);

    $membership?->load('extraPermissions');

    expect($membership?->extraPermissions->pluck('name')->toArray())
        ->toContain('manage-menu');
});

test('non-owner cannot add user to branch', function () {
    $newUser = User::factory()->create();

    $this->actingAs($this->nonMember)
        ->post(route('branch-users.store', $this->branch), [
            'user_id' => $newUser->id,
            'branch_role_id' => $this->managerRole->id,
            'additional_permissions' => [],
        ])
        ->assertForbidden();
});

test('owner can update member access', function () {
    $this->branch->members()->attach($this->member->id);
    $viewReports = Permission::where('name', 'view-reports')->firstOrFail();

    $this->actingAs($this->owner)
        ->patch(route('branch-users.update', [$this->branch, $this->member]), [
            'branch_role_id' => $this->managerRole->id,
            'additional_permissions' => [$viewReports->id],
        ])
        ->assertRedirect();

    $membership = BranchMembership::query()
        ->where('branch_id', $this->branch->id)
        ->where('user_id', $this->member->id)
        ->firstOrFail();

    expect($membership->branch_role_id)->toBe($this->managerRole->id);

    $membership->load('extraPermissions');

    expect($membership->extraPermissions->pluck('name')->toArray())
        ->toContain('view-reports');
});

test('non-owner cannot update member permissions', function () {
    $this->branch->members()->attach($this->member->id);

    $this->actingAs($this->nonMember)
        ->patch(route('branch-users.update', [$this->branch, $this->member]), [
            'branch_role_id' => $this->managerRole->id,
            'additional_permissions' => [],
        ])
        ->assertForbidden();
});

test('owner can remove member from branch', function () {
    $this->branch->members()->attach($this->member->id);

    $this->actingAs($this->owner)
        ->delete(route('branch-users.destroy', [$this->branch, $this->member]))
        ->assertRedirect();

    $this->assertFalse($this->branch->members()->where('user_id', $this->member->id)->exists());
});

test('non-owner cannot remove member from branch', function () {
    $this->branch->members()->attach($this->member->id);

    $this->actingAs($this->nonMember)
        ->delete(route('branch-users.destroy', [$this->branch, $this->member]))
        ->assertForbidden();
});

test('owner cannot modify themselves as owner', function () {
    $this->branch->members()->attach($this->owner->id);

    $this->actingAs($this->owner)
        ->patch(route('branch-users.update', [$this->branch, $this->owner]), [
            'branch_role_id' => null,
            'additional_permissions' => [],
        ])
        ->assertRedirect()
        ->assertSessionHas('error', 'Cannot modify the branch owner.');
});

test('owner cannot remove themselves', function () {
    $this->branch->members()->attach($this->owner->id);

    $this->actingAs($this->owner)
        ->delete(route('branch-users.destroy', [$this->branch, $this->owner]))
        ->assertRedirect()
        ->assertSessionHas('error', 'Cannot remove the branch owner.');
});

test('owner can create new user and add to branch', function () {
    $this->actingAs($this->owner)
        ->post(route('branch-users.store', $this->branch), [
            'email' => 'newkaryawan@example.com',
            'name' => 'New Karyawan',
            'password' => 'password123',
            'password_confirmation' => 'password123',
            'branch_role_id' => $this->managerRole->id,
            'additional_permissions' => [],
        ])
        ->assertRedirect();

    $newUser = User::where('email', 'newkaryawan@example.com')->first();
    expect($newUser)->not->toBeNull();

    $membership = BranchMembership::query()
        ->where('branch_id', $this->branch->id)
        ->where('user_id', $newUser?->id)
        ->first();

    expect($membership)->not->toBeNull();
    expect($membership?->branch_role_id)->toBe($this->managerRole->id);
});

test('owner cannot create duplicate email', function () {
    User::factory()->create(['email' => 'duplicate@example.com']);

    $this->actingAs($this->owner)
        ->post(route('branch-users.store', $this->branch), [
            'email' => 'duplicate@example.com',
            'name' => 'Another User',
            'password' => 'password123',
            'password_confirmation' => 'password123',
            'branch_role_id' => $this->managerRole->id,
            'additional_permissions' => [],
        ])
        ->assertInvalid('email');
});

test('branch owner is shown with full effective permissions', function () {
    Permission::firstOrCreate(['name' => 'manage-supply-chain', 'guard_name' => 'web']);

    $this->branch->members()->attach($this->owner->id);

    $this->actingAs($this->owner)
        ->get(route('branch-users.index', $this->branch))
        ->assertOk()
        ->assertInertia(fn ($page) => $page
            ->where('users.0.is_owner', true)
            ->where('users.0.role', 'owner')
            ->where('users.0.effective_permissions', fn ($permissions) => collect($permissions)->contains('manage-menu')
                && collect($permissions)->contains('view-reports')
                && collect($permissions)->contains('manage-supply-chain'))
        );
});
