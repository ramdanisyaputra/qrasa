<?php

namespace Database\Factories;

use App\Enums\PromoCampaignType;
use App\Models\PromoVoucher;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends Factory<PromoVoucher>
 */
class PromoVoucherFactory extends Factory
{
    /**
     * Define the model's default state.
     *
     * @return array<string, mixed>
     */
    public function definition(): array
    {
        $type = $this->faker->randomElement(['nominal', 'percent']);

        return [
            'code' => strtoupper($this->faker->unique()->bothify('PROMO##')),
            'name' => $this->faker->sentence(3),
            'description' => $this->faker->optional()->sentence(),
            'campaign_type' => PromoCampaignType::Voucher->value,
            'type' => $type,
            'discount_value' => $type === 'nominal' ? $this->faker->numberBetween(10000, 100000) : $this->faker->numberBetween(5, 50),
            'max_discount_amount' => $type === 'percent' ? $this->faker->numberBetween(50000, 500000) : null,
            'min_order_amount' => $this->faker->randomElement([0, 50000, 100000, 200000]),
            'usage_limit' => $this->faker->optional(0.7)->numberBetween(10, 1000),
            'usage_count' => 0,
            'per_customer_limit' => $this->faker->randomElement([1, 2, 5]),
            'valid_from' => now(),
            'valid_until' => now()->addMonths(1),
            'channel_scopes' => null,
            'trigger_config' => null,
            'reward_config' => null,
            'priority' => 100,
            'is_active' => true,
        ];
    }
}
