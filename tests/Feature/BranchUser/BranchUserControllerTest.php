<?php

use App\Models\Branch;
use App\Models\User;
use Spatie\Permission\Models\Permission;
use Spatie\Permission\Models\Role;

beforeEach(function () {
    $this->owner = User::factory()->create();
    $this->member = User::factory()->create();
    $this->nonMember = User::factory()->create();

    $this->branch = Branch::factory()->create(['user_id' => $this->owner->id]);

    // Create test roles and permissions
    Role::firstOrCreate(['name' => 'manager', 'guard_name' => 'web']);
    Role::firstOrCreate(['name' => 'staff', 'guard_name' => 'web']);
    Permission::firstOrCreate(['name' => 'view-reports', 'guard_name' => 'web']);
    Permission::firstOrCreate(['name' => 'manage-menu', 'guard_name' => 'web']);
});

test('owner can view branch users', function () {
    $this->actingAs($this->owner)
        ->get(route('branch-users.index', $this->branch))
        ->assertOk()
        ->assertInertia(fn ($page) => $page
            ->component('branch-users/index')
            ->has('branch')
            ->has('users')
            ->has('available_roles')
            ->has('available_permissions')
        );
});

test('non-owner cannot view branch users', function () {
    $this->actingAs($this->nonMember)
        ->get(route('branch-users.index', $this->branch))
        ->assertForbidden();
});

test('owner can add user to branch', function () {
    $newUser = User::factory()->create();

    $this->actingAs($this->owner)
        ->post(route('branch-users.store', $this->branch), [
            'user_id' => $newUser->id,
            'roles' => [],
            'permissions' => [],
        ])
        ->assertRedirect();

    $this->assertTrue(
        $this->branch->members()->where('user_id', $newUser->id)->exists()
    );
});

test('non-owner cannot add user to branch', function () {
    $newUser = User::factory()->create();

    $this->actingAs($this->nonMember)
        ->post(route('branch-users.store', $this->branch), [
            'user_id' => $newUser->id,
            'roles' => [],
            'permissions' => [],
        ])
        ->assertForbidden();
});

test('owner can update member permissions', function () {
    $this->branch->members()->attach($this->member->id);

    $manager = Role::where('name', 'manager')->first();
    $viewReports = Permission::where('name', 'view-reports')->first();

    $this->actingAs($this->owner)
        ->patch(route('branch-users.update', [$this->branch, $this->member]), [
            'roles' => [$manager->id],
            'permissions' => [$viewReports->id],
        ])
        ->assertRedirect();

    $this->assertTrue($this->member->hasRole('manager'));
    $this->assertTrue($this->member->hasPermissionTo('view-reports'));
});

test('non-owner cannot update member permissions', function () {
    $this->branch->members()->attach($this->member->id);

    $manager = Role::where('name', 'manager')->first();

    $this->actingAs($this->nonMember)
        ->patch(route('branch-users.update', [$this->branch, $this->member]), [
            'roles' => [$manager->id],
            'permissions' => [],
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
    // Owner needs to be added as a member to be processed by updatePermissions
    $this->branch->members()->attach($this->owner->id);

    $this->actingAs($this->owner)
        ->patch(route('branch-users.update', [$this->branch, $this->owner]), [
            'roles' => [],
            'permissions' => [],
        ])
        ->assertRedirect()
        ->assertSessionHas('error', 'Cannot modify the branch owner.');
});

test('owner cannot remove themselves', function () {
    // Owner needs to be added as a member to be processed by destroy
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
            'roles' => [],
            'permissions' => [],
        ])
        ->assertRedirect();

    // New user should be created
    $newUser = User::where('email', 'newkaryawan@example.com')->first();
    $this->assertNotNull($newUser);

    // New user should be added to branch
    $this->assertTrue(
        $this->branch->members()->where('user_id', $newUser->id)->exists()
    );
});

test('owner cannot create duplicate email', function () {
    $existingUser = User::factory()->create(['email' => 'duplicate@example.com']);

    $this->actingAs($this->owner)
        ->post(route('branch-users.store', $this->branch), [
            'email' => 'duplicate@example.com',
            'name' => 'Another User',
            'password' => 'password123',
            'password_confirmation' => 'password123',
            'roles' => [],
            'permissions' => [],
        ])
        ->assertInvalid('email');
});
