<?php

namespace Database\Factories;

use App\Models\Branch;
use App\Models\TaxServiceChargeConfiguration;
use App\Models\Team;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends Factory<TaxServiceChargeConfiguration>
 */
class TaxServiceChargeConfigurationFactory extends Factory
{
    /**
     * Define the model's default state.
     *
     * @return array<string, mixed>
     */
    public function definition(): array
    {
        return [
            'team_id' => Team::factory(),
            'branch_id' => Branch::factory(),
            'tax_type' => 'percent',
            'tax_rate' => 10.00,
            'service_charge_type' => 'percent',
            'service_charge_rate' => 5.00,
            'is_tax_active' => true,
            'is_service_charge_active' => false,
        ];
    }
}
