<?php

namespace Database\Factories;

use App\Models\Branch;
use App\Models\MenuCategory;
use App\Models\MenuItem;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends Factory<MenuItem>
 */
class MenuItemFactory extends Factory
{
    /**
     * Define the model's default state.
     *
     * @return array<string, mixed>
     */
    public function definition(): array
    {
        return [
            'branch_id' => Branch::factory(),
            'menu_category_id' => function (array $attributes): int {
                return MenuCategory::factory()
                    ->create(['branch_id' => $attributes['branch_id']])
                    ->id;
            },
            'name' => fake()->unique()->words(3, true),
            'slug' => fake()->unique()->lexify('menu-item-??????'),
            'description' => fake()->optional()->sentence(),
            'price' => fake()->randomFloat(2, 10000, 250000),
            'image_url' => fake()->optional()->imageUrl(),
            'is_available' => true,
            'track_inventory' => fake()->boolean(30),
            'stock_quantity' => function (array $attributes): ?int {
                return $attributes['track_inventory']
                    ? fake()->numberBetween(0, 120)
                    : null;
            },
            'stock_reset_frequency' => null,
            'stock_reset_quantity' => null,
            'last_stock_reset_at' => null,
        ];
    }
}
