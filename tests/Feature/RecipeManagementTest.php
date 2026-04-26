<?php

use App\Models\Branch;
use App\Models\Ingredient;
use App\Models\MenuCategory;
use App\Models\MenuItem;
use App\Models\User;
use Inertia\Testing\AssertableInertia;

it('allows an owner to open the recipe builder page for their branch', function () {
    $owner = User::factory()->create();
    $branch = Branch::factory()->create([
        'user_id' => $owner->id,
    ]);

    $this->actingAs($owner)
        ->get(route('supply-chain.recipes.index', ['branch_id' => $branch->id]))
        ->assertOk()
        ->assertInertia(fn (AssertableInertia $page) => $page
            ->component('supply-chain/recipes/index')
            ->where('selectedBranchId', $branch->id)
        );
});

it('allows an owner to create and replace recipe rows for a menu item', function () {
    $owner = User::factory()->create();
    $branch = Branch::factory()->create([
        'user_id' => $owner->id,
    ]);
    $category = MenuCategory::factory()->create([
        'branch_id' => $branch->id,
    ]);
    $menuItem = MenuItem::factory()->create([
        'branch_id' => $branch->id,
        'menu_category_id' => $category->id,
        'track_inventory' => false,
        'stock_quantity' => null,
    ]);
    $ingredientOne = Ingredient::factory()->create([
        'user_id' => $owner->id,
        'branch_id' => $branch->id,
        'unit' => 'gram',
    ]);
    $ingredientTwo = Ingredient::factory()->create([
        'user_id' => $owner->id,
        'branch_id' => $branch->id,
        'unit' => 'ml',
    ]);

    $this->actingAs($owner);

    $this->put(route('supply-chain.recipes.upsert', $menuItem), [
        'yield_quantity' => 2,
        'notes' => 'Batch untuk dua porsi',
        'ingredients' => [
            [
                'ingredient_id' => $ingredientOne->id,
                'quantity' => 150,
                'unit' => 'gram',
                'conversion_factor' => 1,
                'waste_factor' => 0.05,
            ],
            [
                'ingredient_id' => $ingredientTwo->id,
                'quantity' => 30,
                'unit' => 'ml',
                'conversion_factor' => 1,
                'waste_factor' => 0,
            ],
        ],
    ])->assertRedirect(route('supply-chain.recipes.index', [
        'branch_id' => $branch->id,
        'menu_item_id' => $menuItem->id,
    ]));

    $recipe = $menuItem->fresh()->recipe;

    expect($recipe)->not->toBeNull()
        ->and((float) $recipe->yield_quantity)->toBe(2.0)
        ->and($recipe->ingredients()->count())->toBe(2);

    $this->put(route('supply-chain.recipes.upsert', $menuItem), [
        'yield_quantity' => 1,
        'notes' => 'Satu porsi',
        'ingredients' => [
            [
                'ingredient_id' => $ingredientOne->id,
                'quantity' => 200,
                'unit' => 'gram',
                'conversion_factor' => 1,
                'waste_factor' => 0.1,
            ],
        ],
    ])->assertRedirect(route('supply-chain.recipes.index', [
        'branch_id' => $branch->id,
        'menu_item_id' => $menuItem->id,
    ]));

    $recipe = $menuItem->fresh()->recipe;

    expect((float) $recipe->yield_quantity)->toBe(1.0)
        ->and($recipe->ingredients()->count())->toBe(1);
});
