<?php

namespace Database\Factories;

use App\Models\Branch;
use App\Models\User;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends Factory<Branch>
 */
class BranchFactory extends Factory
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
            'name' => fake()->company().' Branch',
            'slug' => fake()->unique()->lexify('branch-??????'),
            'phone' => fake()->numerify('08##########'),
            'address' => fake()->address(),
            'currency_code' => 'IDR',
            'primary_color' => null,
            'secondary_color' => null,
            'logo_path' => null,
            'receipt_logo_path' => null,
            'guest_language' => 'en',
            'is_active' => true,
        ];
    }
}
