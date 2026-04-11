<?php

use App\Models\Branch;
use App\Models\TaxServiceChargeConfiguration;
use App\Models\Team;
use App\Services\TaxServiceChargeService;

it('calculates percentage tax correctly', function () {
    $team = Team::factory()->create();
    $branch = Branch::factory()->create(['team_id' => $team->id]);
    $config = TaxServiceChargeConfiguration::factory()->create([
        'branch_id' => $branch->id,
        'team_id' => $team->id,
        'tax_type' => 'percent',
        'tax_rate' => 10.00,
        'is_tax_active' => true,
    ]);

    $tax = $config->calculateTax(100000.0);

    expect($tax)->toBe(10000.0);
});

it('calculates service totals with tax and discount', function () {
    $team = Team::factory()->create();
    $branch = Branch::factory()->create(['team_id' => $team->id]);
    TaxServiceChargeConfiguration::factory()->create([
        'branch_id' => $branch->id,
        'team_id' => $team->id,
        'tax_type' => 'percent',
        'tax_rate' => 10.00,
        'service_charge_type' => 'percent',
        'service_charge_rate' => 5.00,
        'is_tax_active' => true,
        'is_service_charge_active' => true,
    ]);

    $service = new TaxServiceChargeService;
    $totals = $service->calculateTotals(100000.0, 10000.0, $branch);

    expect($totals['subtotal'])->toBe(100000.0);
    expect($totals['discount_amount'])->toBe(10000.0);
    expect($totals['tax_amount'])->toBe(9000.0);
    expect($totals['service_amount'])->toBe(4500.0);
    expect($totals['total_amount'])->toBe(103500.0);
});
