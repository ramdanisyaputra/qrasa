<?php

namespace App\Services;

use App\Models\MenuItem;
use App\Models\Recipe;
use App\Models\RecipeIngredient;
use Illuminate\Support\Collection;

class RecipeService
{
    /**
     * Calculate ingredient usage in stock units for a given menu item quantity.
     *
     * @return Collection<int, array<string, mixed>>
     */
    public function calculateIngredientNeed(MenuItem $menuItem, int $quantity): Collection
    {
        $menuItem->loadMissing('recipe.ingredients.ingredient');

        $recipe = $menuItem->recipe;

        if ($recipe === null || $quantity <= 0) {
            return collect();
        }

        $yieldQuantity = max((float) $recipe->yield_quantity, 0.001);

        return $recipe->ingredients
            ->map(function (RecipeIngredient $recipeIngredient) use ($menuItem, $quantity, $yieldQuantity): ?array {
                $ingredient = $recipeIngredient->ingredient;

                if ($ingredient === null) {
                    return null;
                }

                $baseQuantity = (float) $recipeIngredient->quantity;
                $conversionFactor = (float) $recipeIngredient->conversion_factor;
                $wasteFactor = (float) $recipeIngredient->waste_factor;

                $requiredQuantity = round(
                    (($baseQuantity * $conversionFactor) * (1 + $wasteFactor) * $quantity) / $yieldQuantity,
                    3,
                );

                if (abs($requiredQuantity) < 0.0005) {
                    return null;
                }

                return [
                    'ingredient' => $ingredient,
                    'ingredient_id' => (int) $ingredient->id,
                    'quantity' => $requiredQuantity,
                    'recipe_unit' => $recipeIngredient->unit,
                    'stock_unit' => $ingredient->unit,
                    'waste_factor' => $wasteFactor,
                    'menu_item_id' => (int) $menuItem->id,
                    'menu_item_name' => $menuItem->name,
                ];
            })
            ->filter()
            ->values();
    }

    /**
     * Estimate ingredient cost for one serving of a recipe.
     */
    public function estimateCostPerServing(?Recipe $recipe): float
    {
        if ($recipe === null) {
            return 0.0;
        }

        $recipe->loadMissing('ingredients.ingredient');

        $yieldQuantity = max((float) $recipe->yield_quantity, 0.001);

        $cost = $recipe->ingredients->sum(function (RecipeIngredient $recipeIngredient) use ($yieldQuantity): float {
            $ingredient = $recipeIngredient->ingredient;

            if ($ingredient === null) {
                return 0.0;
            }

            return (
                (float) $recipeIngredient->quantity
                * (float) $recipeIngredient->conversion_factor
                * (1 + (float) $recipeIngredient->waste_factor)
                * (float) $ingredient->unit_cost
            ) / $yieldQuantity;
        });

        return round((float) $cost, 2);
    }
}
