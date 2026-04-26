<?php

namespace Database\Factories;

use App\Models\Ingredient;
use App\Models\Recipe;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends Factory<\App\Models\RecipeIngredient>
 */
class RecipeIngredientFactory extends Factory
{
    /**
     * Define the model's default state.
     *
     * @return array<string, mixed>
     */
    public function definition(): array
    {
        return [
            'recipe_id' => Recipe::factory(),
            'ingredient_id' => Ingredient::factory(),
            'quantity' => fake()->randomFloat(3, 0.05, 3),
            'unit' => fake()->randomElement(['kg', 'gram', 'liter', 'ml', 'pcs']),
            'conversion_factor' => 1,
            'waste_factor' => fake()->randomFloat(4, 0, 0.2),
        ];
    }
}
