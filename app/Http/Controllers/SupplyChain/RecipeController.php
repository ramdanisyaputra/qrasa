<?php

namespace App\Http\Controllers\SupplyChain;

use App\Http\Controllers\Controller;
use App\Http\Requests\SupplyChain\SaveRecipeRequest;
use App\Models\Branch;
use App\Models\Ingredient;
use App\Models\MenuItem;
use App\Models\Recipe;
use App\Services\RecipeService;
use App\Support\BranchUrlScope;
use App\Support\PreferredBranchResolver;
use Illuminate\Database\Eloquent\Collection;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\DB;
use Inertia\Inertia;
use Inertia\Response;

class RecipeController extends Controller
{
    /**
     * Get branches where the current user can manage supply chain.
     */
    private function getManageableBranches(): Collection
    {
        $user = Auth::user();

        if ($user === null) {
            return new Collection;
        }

        return $user
            ->accessibleBranchesQuery()
            ->orderBy('name')
            ->get(['id', 'name', 'slug'])
            ->filter(fn (Branch $branch): bool => $user->hasBranchPermission($branch, 'manage-supply-chain'))
            ->values();
    }

    /**
     * Display the recipe builder page.
     */
    public function index(
        Request $request,
        RecipeService $recipeService,
        PreferredBranchResolver $preferredBranchResolver,
    ): Response {
        $branches = $this->getManageableBranches();

        abort_if($branches->isEmpty(), 403);
        $selectedBranchId = $preferredBranchResolver->resolve($request, $branches);

        $menuItems = MenuItem::query()
            ->where('branch_id', $selectedBranchId)
            ->with([
                'category:id,name',
                'recipe.ingredients.ingredient:id,name,unit,unit_cost',
            ])
            ->orderBy('name')
            ->get()
            ->map(function (MenuItem $menuItem) use ($recipeService): array {
                /** @var Recipe|null $recipe */
                $recipe = $menuItem->recipe;

                return [
                    'id' => (int) $menuItem->id,
                    'name' => $menuItem->name,
                    'category_name' => $menuItem->category?->name,
                    'price' => round((float) $menuItem->price, 2),
                    'recipe' => $recipe === null ? null : [
                        'id' => (int) $recipe->id,
                        'yield_quantity' => round((float) $recipe->yield_quantity, 3),
                        'notes' => $recipe->notes,
                        'estimated_cost_per_serving' => $recipeService->estimateCostPerServing($recipe),
                        'ingredients' => $recipe->ingredients
                            ->map(fn ($recipeIngredient) => [
                                'id' => (int) $recipeIngredient->id,
                                'ingredient_id' => (int) $recipeIngredient->ingredient_id,
                                'ingredient_name' => $recipeIngredient->ingredient?->name,
                                'stock_unit' => $recipeIngredient->ingredient?->unit,
                                'quantity' => round((float) $recipeIngredient->quantity, 3),
                                'unit' => $recipeIngredient->unit,
                                'conversion_factor' => round((float) $recipeIngredient->conversion_factor, 6),
                                'waste_factor' => round((float) $recipeIngredient->waste_factor, 4),
                            ])
                            ->values(),
                    ],
                ];
            })
            ->values();

        $ingredients = Ingredient::query()
            ->where('branch_id', $selectedBranchId)
            ->where('is_active', true)
            ->orderBy('name')
            ->get(['id', 'name', 'unit', 'unit_cost', 'stock_quantity'])
            ->map(fn (Ingredient $ingredient) => [
                'id' => (int) $ingredient->id,
                'name' => $ingredient->name,
                'unit' => $ingredient->unit,
                'unit_cost' => round((float) $ingredient->unit_cost, 2),
                'stock_quantity' => round((float) $ingredient->stock_quantity, 3),
            ])
            ->values();

        return Inertia::render('supply-chain/recipes/index', [
            'branches' => $branches
                ->map(fn (Branch $branch) => [
                    'id' => (int) $branch->id,
                    'name' => $branch->name,
                    'slug' => $branch->slug,
                ])
                ->values(),
            'selectedBranchId' => $selectedBranchId,
            'selectedMenuItemId' => $request->integer('menu_item_id'),
            'menuItems' => $menuItems,
            'ingredients' => $ingredients,
            'metrics' => [
                'menu_items' => $menuItems->count(),
                'configured_recipes' => $menuItems->filter(fn (array $item) => $item['recipe'] !== null)->count(),
                'active_ingredients' => $ingredients->count(),
            ],
        ]);
    }

    /**
     * Create or replace the recipe for a menu item.
     */
    public function upsert(
        SaveRecipeRequest $request,
        MenuItem $menu_item,
    ): RedirectResponse {
        abort_unless($request->user()?->hasBranchPermission((int) $menu_item->branch_id, 'manage-supply-chain'), 403);

        $payload = $request->validated();

        DB::transaction(function () use ($menu_item, $payload): void {
            $recipe = Recipe::query()->updateOrCreate(
                ['menu_item_id' => $menu_item->id],
                [
                    'branch_id' => $menu_item->branch_id,
                    'yield_quantity' => $payload['yield_quantity'],
                    'notes' => $payload['notes'] ?? null,
                ],
            );

            $recipe->ingredients()->delete();

            $recipe->ingredients()->createMany(
                collect($payload['ingredients'])
                    ->map(fn (array $ingredient) => [
                        'ingredient_id' => $ingredient['ingredient_id'],
                        'quantity' => $ingredient['quantity'],
                        'unit' => $ingredient['unit'],
                        'conversion_factor' => $ingredient['conversion_factor'],
                        'waste_factor' => $ingredient['waste_factor'] ?? 0,
                    ])
                    ->values()
                    ->all(),
            );
        });

        Inertia::flash('toast', [
            'type' => 'success',
            'message' => __('Recipe saved.'),
        ]);

        return to_route('supply-chain.recipes.index', BranchUrlScope::query((int) $menu_item->branch_id, [
            'menu_item_id' => $menu_item->id,
        ]));
    }

    /**
     * Delete the recipe attached to a menu item.
     */
    public function destroy(Request $request, MenuItem $menu_item): RedirectResponse
    {
        abort_unless($request->user()?->hasBranchPermission((int) $menu_item->branch_id, 'manage-supply-chain'), 403);

        $menu_item->recipe()->delete();

        Inertia::flash('toast', [
            'type' => 'success',
            'message' => __('Recipe deleted.'),
        ]);

        return to_route('supply-chain.recipes.index', BranchUrlScope::query((int) $menu_item->branch_id, [
            'menu_item_id' => $menu_item->id,
        ]));
    }
}
