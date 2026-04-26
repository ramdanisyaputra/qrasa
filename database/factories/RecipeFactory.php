<?php

namespace Database\Factories;

use App\Models\Branch;
use App\Models\MenuCategory;
use App\Models\MenuItem;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends Factory<\App\Models\Recipe>
 */
class RecipeFactory extends Factory
{
    /**
     * Define the model's default state.
     *
     * @return array<string, mixed>
     */
    public function definition(): array
    {
        return [
            'menu_item_id' => function (array $attributes): int {
                $branchId = $attributes['branch_id'] ?? Branch::factory()->create()->id;

                return MenuItem::factory()->create([
                    'branch_id' => $branchId,
                    'menu_category_id' => MenuCategory::factory()->create([
                        'branch_id' => $branchId,
                    ])->id,
                ])->id;
            },
            'branch_id' => Branch::factory(),
            'yield_quantity' => fake()->randomFloat(3, 1, 5),
            'notes' => fake()->optional()->sentence(),
        ];
    }
}
