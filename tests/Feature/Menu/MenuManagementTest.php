<?php

use App\Enums\TeamRole;
use App\Models\Branch;
use App\Models\MenuCategory;
use App\Models\MenuItem;
use App\Models\Team;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;

uses(RefreshDatabase::class);

test('team members can access menu index', function () {
    /** @var User $user */
    $user = User::factory()->create();

    $response = $this
        ->actingAs($user)
        ->get(route('menu.index', ['current_team' => $user->currentTeam->slug]));

    $response->assertSuccessful();
});

test('owners can create menu categories', function () {
    /** @var User $owner */
    $owner = User::factory()->create();

    $branch = Branch::factory()->create([
        'team_id' => $owner->currentTeam->id,
    ]);

    $response = $this
        ->actingAs($owner)
        ->post(route('menu-categories.store', ['current_team' => $owner->currentTeam->slug]), [
            'branch_id' => $branch->id,
            'name' => 'Minuman Dingin',
            'sort_order' => 2,
            'is_active' => true,
        ]);

    $response->assertRedirect(route('menu.index', [
        'current_team' => $owner->currentTeam->slug,
        'branch_id' => $branch->id,
    ]));

    $this->assertDatabaseHas('menu_categories', [
        'branch_id' => $branch->id,
        'name' => 'Minuman Dingin',
        'slug' => 'minuman-dingin',
    ]);
});

test('members cannot create menu categories', function () {
    /** @var User $owner */
    $owner = User::factory()->create();
    /** @var User $member */
    $member = User::factory()->create();

    $team = $owner->currentTeam;
    $branch = Branch::factory()->create(['team_id' => $team->id]);

    $team->members()->attach($member, ['role' => TeamRole::Member->value]);
    $member->switchTeam($team);

    $response = $this
        ->actingAs($member)
        ->post(route('menu-categories.store', ['current_team' => $team->slug]), [
            'branch_id' => $branch->id,
            'name' => 'Makanan',
        ]);

    $response->assertForbidden();
});

test('owners can update menu categories', function () {
    /** @var User $owner */
    $owner = User::factory()->create();

    $branch = Branch::factory()->create(['team_id' => $owner->currentTeam->id]);
    $category = MenuCategory::factory()->create([
        'branch_id' => $branch->id,
        'name' => 'Makanan Lama',
        'slug' => 'makanan-lama',
    ]);

    $response = $this
        ->actingAs($owner)
        ->patch(route('menu-categories.update', [
            'current_team' => $owner->currentTeam->slug,
            'menu_category' => $category->id,
        ]), [
            'branch_id' => $branch->id,
            'name' => 'Makanan Baru',
            'sort_order' => 8,
            'is_active' => false,
        ]);

    $response->assertRedirect(route('menu.index', [
        'current_team' => $owner->currentTeam->slug,
        'branch_id' => $branch->id,
    ]));

    $this->assertDatabaseHas('menu_categories', [
        'id' => $category->id,
        'name' => 'Makanan Baru',
        'slug' => 'makanan-baru',
        'is_active' => false,
    ]);
});

test('owners can create menu items', function () {
    /** @var User $owner */
    $owner = User::factory()->create();

    $branch = Branch::factory()->create(['team_id' => $owner->currentTeam->id]);
    $category = MenuCategory::factory()->create([
        'branch_id' => $branch->id,
    ]);

    $response = $this
        ->actingAs($owner)
        ->post(route('menu-items.store', ['current_team' => $owner->currentTeam->slug]), [
            'branch_id' => $branch->id,
            'menu_category_id' => $category->id,
            'name' => 'Nasi Goreng Rendang',
            'description' => 'Nasi goreng dengan topping rendang.',
            'price' => 39000,
            'is_available' => true,
            'track_inventory' => true,
            'stock_quantity' => 12,
        ]);

    $response->assertRedirect(route('menu.index', [
        'current_team' => $owner->currentTeam->slug,
        'branch_id' => $branch->id,
    ]));

    $this->assertDatabaseHas('menu_items', [
        'branch_id' => $branch->id,
        'menu_category_id' => $category->id,
        'name' => 'Nasi Goreng Rendang',
        'slug' => 'nasi-goreng-rendang',
        'track_inventory' => true,
        'stock_quantity' => 12,
    ]);
});

test('owners can save menu item customization options', function () {
    /** @var User $owner */
    $owner = User::factory()->create();

    $branch = Branch::factory()->create(['team_id' => $owner->currentTeam->id]);
    $category = MenuCategory::factory()->create([
        'branch_id' => $branch->id,
    ]);

    $response = $this
        ->actingAs($owner)
        ->post(route('menu-items.store', ['current_team' => $owner->currentTeam->slug]), [
            'branch_id' => $branch->id,
            'menu_category_id' => $category->id,
            'name' => 'Ramen Custom',
            'price' => 51000,
            'customization_options' => "[Pedas][1][2][3][4]\n[Soup][Shoyu][Miso]",
        ]);

    $response->assertRedirect(route('menu.index', [
        'current_team' => $owner->currentTeam->slug,
        'branch_id' => $branch->id,
    ]));

    $item = MenuItem::query()->where('name', 'Ramen Custom')->firstOrFail();

    expect($item->customization_options)->toBe([
        ['label' => 'Pedas', 'values' => ['1', '2', '3', '4']],
        ['label' => 'Soup', 'values' => ['Shoyu', 'Miso']],
    ]);
});

test('owners can upload menu item image to public disk', function () {
    Storage::fake('public');

    /** @var User $owner */
    $owner = User::factory()->create();

    $branch = Branch::factory()->create(['team_id' => $owner->currentTeam->id]);
    $category = MenuCategory::factory()->create([
        'branch_id' => $branch->id,
    ]);

    $response = $this
        ->actingAs($owner)
        ->post(route('menu-items.store', ['current_team' => $owner->currentTeam->slug]), [
            'branch_id' => $branch->id,
            'menu_category_id' => $category->id,
            'name' => 'Ayam Bakar Madu',
            'price' => 42000,
            'image' => UploadedFile::fake()->image('ayam-bakar.jpg'),
        ]);

    $response->assertRedirect(route('menu.index', [
        'current_team' => $owner->currentTeam->slug,
        'branch_id' => $branch->id,
    ]));

    $item = MenuItem::query()->where('name', 'Ayam Bakar Madu')->firstOrFail();

    expect($item->image_url)->not()->toBeNull();
    expect(Storage::disk('public')->exists($item->image_url))->toBeTrue();
});

test('members cannot create menu items', function () {
    /** @var User $owner */
    $owner = User::factory()->create();
    /** @var User $member */
    $member = User::factory()->create();

    $team = $owner->currentTeam;
    $branch = Branch::factory()->create(['team_id' => $team->id]);
    $category = MenuCategory::factory()->create(['branch_id' => $branch->id]);

    $team->members()->attach($member, ['role' => TeamRole::Member->value]);
    $member->switchTeam($team);

    $response = $this
        ->actingAs($member)
        ->post(route('menu-items.store', ['current_team' => $team->slug]), [
            'branch_id' => $branch->id,
            'menu_category_id' => $category->id,
            'name' => 'Es Teh Manis',
            'price' => 9000,
        ]);

    $response->assertForbidden();
});

test('menu item updates are scoped to current team branch validation', function () {
    /** @var User $owner */
    $owner = User::factory()->create();

    $otherTeam = Team::factory()->create();
    $otherTeam->members()->attach($owner, ['role' => TeamRole::Admin->value]);

    $branch = Branch::factory()->create(['team_id' => $owner->currentTeam->id]);
    $category = MenuCategory::factory()->create(['branch_id' => $branch->id]);
    $item = MenuItem::factory()->create([
        'branch_id' => $branch->id,
        'menu_category_id' => $category->id,
    ]);

    $response = $this
        ->actingAs($owner)
        ->patch(route('menu-items.update', [
            'current_team' => $otherTeam->slug,
            'menu_item' => $item->id,
        ]), [
            'branch_id' => $branch->id,
            'menu_category_id' => $category->id,
            'name' => 'Tidak Valid',
            'price' => 10000,
        ]);

    $response->assertSessionHasErrors('branch_id');
});

test('owners can delete menu items', function () {
    /** @var User $owner */
    $owner = User::factory()->create();

    $branch = Branch::factory()->create(['team_id' => $owner->currentTeam->id]);
    $category = MenuCategory::factory()->create(['branch_id' => $branch->id]);
    $item = MenuItem::factory()->create([
        'branch_id' => $branch->id,
        'menu_category_id' => $category->id,
    ]);

    $response = $this
        ->actingAs($owner)
        ->delete(route('menu-items.destroy', [
            'current_team' => $owner->currentTeam->slug,
            'menu_item' => $item->id,
        ]));

    $response->assertRedirect(route('menu.index', [
        'current_team' => $owner->currentTeam->slug,
        'branch_id' => $branch->id,
    ]));

    $this->assertDatabaseMissing('menu_items', ['id' => $item->id]);
});
