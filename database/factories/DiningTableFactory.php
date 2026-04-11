<?php

namespace Database\Factories;

use App\Models\Branch;
use App\Models\DiningTable;
use Illuminate\Database\Eloquent\Factories\Factory;
use Illuminate\Support\Str;

/**
 * @extends Factory<DiningTable>
 */
class DiningTableFactory extends Factory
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
            'code' => strtoupper(fake()->unique()->bothify('T-##')),
            'qr_token' => Str::lower(Str::random(40)),
            'seats' => fake()->numberBetween(2, 10),
            'status' => 'available',
        ];
    }
}
