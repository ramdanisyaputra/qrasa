<?php

use App\Models\Branch;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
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

test('owners can save branch branding settings', function () {
    Storage::fake('public');

    $owner = User::factory()->create();

    $response = $this
        ->actingAs($owner)
        ->post(route('branches.store'), [
            'name' => 'Branch Brand',
            'phone' => '081234567890',
            'address' => 'Brand address',
            'currency_code' => 'IDR',
            'primary_color' => '#123abc',
            'secondary_color' => '#456def',
            'guest_language' => 'id',
            'logo' => UploadedFile::fake()->image('logo.png'),
            'receipt_logo' => UploadedFile::fake()->image('receipt.png'),
            'is_active' => true,
        ]);

    $response->assertRedirect(route('branches.index'));

    $branch = Branch::query()
        ->where('user_id', $owner->id)
        ->where('name', 'Branch Brand')
        ->firstOrFail();

    expect($branch->primary_color)->toBe('#123abc');
    expect($branch->secondary_color)->toBe('#456def');
    expect($branch->guest_language)->toBe('id');
    expect($branch->logo_path)->not->toBeNull();
    expect($branch->receipt_logo_path)->not->toBeNull();

    Storage::disk('public')->assertExists($branch->logo_path);
    Storage::disk('public')->assertExists($branch->receipt_logo_path);

    $this->actingAs($owner)
        ->get(route('branches.index'))
        ->assertOk()
        ->assertInertia(fn (AssertableInertia $page) => $page
            ->where('branches.0.primary_color', '#123abc')
            ->where('branches.0.secondary_color', '#456def')
            ->where('branches.0.guest_language', 'id')
            ->where('branches.0.logo_url', '/storage/'.$branch->logo_path)
            ->where('branches.0.receipt_logo_url', '/storage/'.$branch->receipt_logo_path)
        );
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
