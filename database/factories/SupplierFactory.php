<?php

namespace Database\Factories;

use App\Models\Branch;
use App\Models\User;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends Factory<\App\Models\Supplier>
 */
class SupplierFactory extends Factory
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
            'name' => fake()->company(),
            'contact_person' => fake()->name(),
            'phone' => fake()->phoneNumber(),
            'email' => fake()->safeEmail(),
            'address' => fake()->address(),
            'payment_terms' => fake()->randomElement(['cod', 'net_7', 'net_14', 'net_30']),
            'is_active' => true,
            'notes' => fake()->optional()->sentence(),
        ];
    }
}
