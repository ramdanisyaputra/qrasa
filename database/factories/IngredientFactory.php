<?php

namespace Database\Factories;

use App\Models\Branch;
use App\Models\Supplier;
use App\Models\User;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends Factory<\App\Models\Ingredient>
 */
class IngredientFactory extends Factory
{
    /**
     * Define the model's default state.
     *
     * @return array<string, mixed>
     */
    public function definition(): array
    {
        return [
            'user_id' => User::factory(),
            'branch_id' => function (array $attributes): int {
                return Branch::factory()->create([
                    'user_id' => $attributes['user_id'],
                ])->id;
            },
            'supplier_id' => function (array $attributes): int {
                return Supplier::factory()->create([
                    'user_id' => $attributes['user_id'],
                    'branch_id' => $attributes['branch_id'],
                ])->id;
            },
            'name' => fake()->unique()->words(2, true),
            'sku' => fake()->unique()->bothify('ING-###??'),
            'unit' => fake()->randomElement(['kg', 'gram', 'liter', 'ml', 'pcs']),
            'unit_cost' => fake()->randomFloat(2, 500, 50000),
            'stock_quantity' => fake()->randomFloat(3, 0, 100),
            'min_stock_level' => fake()->randomFloat(3, 0, 20),
            'reorder_quantity' => fake()->randomFloat(3, 0, 30),
            'expiry_tracking' => fake()->boolean(20),
            'is_active' => true,
        ];
    }
}
