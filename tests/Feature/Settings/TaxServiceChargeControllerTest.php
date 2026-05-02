<?php

use App\Models\Branch;
use App\Models\TaxServiceChargeConfiguration;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Inertia\Testing\AssertableInertia;
use Spatie\Permission\Models\Permission;
use Spatie\Permission\Models\Role;

uses(RefreshDatabase::class);

test('owner can view tax and service charge settings page', function () {
    Permission::firstOrCreate(['name' => 'manage-tax-settings', 'guard_name' => 'web']);

    /** @var User $owner */
    $owner = User::factory()->create();
    /** @var Branch $branch */
    $branch = Branch::factory()->create([
        'user_id' => $owner->id,
        'name' => 'QRasa Senopati',
    ]);

    $this->actingAs($owner)
        ->get(route('tax-service-charge.index', ['branch' => $branch->slug]))
        ->assertOk()
        ->assertInertia(fn (AssertableInertia $page) => $page
            ->component('tax-service-charge/index')
            ->where('branch.slug', $branch->slug)
            ->has('configuration')
            ->has('preview')
        );
});

test('owner can update tax settings with large nominal service charge', function () {
    Permission::firstOrCreate(['name' => 'manage-tax-settings', 'guard_name' => 'web']);

    /** @var User $owner */
    $owner = User::factory()->create();
    /** @var Branch $branch */
    $branch = Branch::factory()->create([
        'user_id' => $owner->id,
        'name' => 'QRasa Tebet',
    ]);

    $response = $this->actingAs($owner)
        ->patch(route('tax-service-charge.update', $branch), [
            'tax_type' => 'percent',
            'tax_rate' => 12,
            'service_charge_type' => 'nominal',
            'service_charge_rate' => 5000,
            'is_tax_active' => true,
            'is_service_charge_active' => true,
        ]);

    $response->assertRedirect(route('tax-service-charge.index', ['branch' => $branch->slug]));

    $configuration = TaxServiceChargeConfiguration::query()
        ->where('branch_id', $branch->id)
        ->firstOrFail();

    expect($configuration->tax_type)->toBe('percent');
    expect((float) $configuration->tax_rate)->toBe(12.0);
    expect($configuration->service_charge_type)->toBe('nominal');
    expect((float) $configuration->service_charge_rate)->toBe(5000.0);
    expect($configuration->is_tax_active)->toBeTrue();
    expect($configuration->is_service_charge_active)->toBeTrue();
});

test('owner role cannot view tax and service charge settings for another owners branch', function () {
    Permission::firstOrCreate(['name' => 'manage-tax-settings', 'guard_name' => 'web']);
    Role::firstOrCreate(['name' => 'owner', 'guard_name' => 'web']);

    /** @var User $owner */
    $owner = User::factory()->create();
    $owner->assignRole('owner');
    $ownedBranch = $owner->branches()->firstOrFail();

    /** @var Branch $branch */
    $foreignBranch = Branch::factory()->create([
        'user_id' => User::factory()->create()->id,
        'name' => 'QRasa Any Branch',
    ]);

    $this->actingAs($owner)
        ->get(route('tax-service-charge.index', ['branch' => $foreignBranch->slug]))
        ->assertOk()
        ->assertInertia(fn (AssertableInertia $page) => $page
            ->component('tax-service-charge/index')
            ->where('branch.slug', $ownedBranch->slug)
        );
});

test('branch member without tax settings permission cannot open tax settings page', function () {
    Permission::firstOrCreate(['name' => 'manage-tax-settings', 'guard_name' => 'web']);

    /** @var User $owner */
    $owner = User::factory()->create();
    /** @var User $member */
    $member = User::factory()->create();
    /** @var Branch $branch */
    $branch = Branch::factory()->create(['user_id' => $owner->id]);

    $member->branches()->delete();

    $role = $branch->roles()->create([
        'name' => 'cashier',
        'description' => 'No tax settings permission',
    ]);

    $branch->members()->attach($member->id, [
        'branch_role_id' => $role->id,
    ]);

    $this->actingAs($member)
        ->get(route('tax-service-charge.index', ['branch' => $branch->slug]))
        ->assertForbidden();
});

test('legacy tax settings url redirects to standalone tax page', function () {
    Permission::firstOrCreate(['name' => 'manage-tax-settings', 'guard_name' => 'web']);

    /** @var User $owner */
    $owner = User::factory()->create();
    /** @var Branch $branch */
    $branch = Branch::factory()->create([
        'user_id' => $owner->id,
        'name' => 'QRasa Redirect Test',
    ]);

    $this->actingAs($owner)
        ->get("/{$branch->slug}/settings/tax-service-charge")
        ->assertRedirect(route('tax-service-charge.index', ['branch' => $branch->slug]));
});
