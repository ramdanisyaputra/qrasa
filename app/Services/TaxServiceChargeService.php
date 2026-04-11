<?php

namespace App\Services;

use App\Models\Branch;
use App\Models\TaxServiceChargeConfiguration;

class TaxServiceChargeService
{
    /**
     * Get tax and service charge configuration for a branch.
     */
    public function getConfiguration(Branch $branch): TaxServiceChargeConfiguration
    {
        $config = TaxServiceChargeConfiguration::query()
            ->where('branch_id', $branch->id)
            ->where('team_id', $branch->team_id)
            ->first();

        if (! $config) {
            $config = TaxServiceChargeConfiguration::create([
                'team_id' => $branch->team_id,
                'branch_id' => $branch->id,
                'tax_type' => 'percent',
                'tax_rate' => 10.00,
                'service_charge_type' => 'percent',
                'service_charge_rate' => 0,
                'is_tax_active' => true,
                'is_service_charge_active' => false,
            ]);
        }

        return $config;
    }

    /**
     * Calculate total with tax and service charge applied.
     *
     * @return array{subtotal: float, discount_amount: float, tax_amount: float, service_amount: float, total_amount: float}
     */
    public function calculateTotals(float $subtotal, float $discountAmount, Branch $branch): array
    {
        $config = $this->getConfiguration($branch);

        // Apply discount to subtotal to get taxable amount
        $taxableAmount = $subtotal - $discountAmount;

        // Calculate tax on taxable amount
        $taxAmount = (float) $config->calculateTax($taxableAmount);

        // Calculate service charge on taxable amount
        $serviceAmount = (float) $config->calculateServiceCharge($taxableAmount);

        // Total = subtotal - discount + tax + service charge
        $totalAmount = $subtotal - $discountAmount + $taxAmount + $serviceAmount;

        return [
            'subtotal' => $subtotal,
            'discount_amount' => $discountAmount,
            'tax_amount' => round($taxAmount, 2),
            'service_amount' => round($serviceAmount, 2),
            'total_amount' => round($totalAmount, 2),
        ];
    }
}
