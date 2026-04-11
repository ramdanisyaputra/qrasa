<?php

use App\Models\Branch;
use App\Models\DiningTable;
use App\Models\MenuItem;
use App\Models\MenuCategory;
use App\Models\Team;
use App\Models\TaxServiceChargeConfiguration;
use App\Services\TaxServiceChargeService;

it('calculates percentage tax correctly', function () {
    $subtotal = 100000.0;
    $team = Team::factory()->create();
    $branch = Branch::factory()->create(['team_id' => $team->id]);
    $config = TaxServiceChargeConfiguration::factory()->create([
        'branch_id' => $branch->id,
        'team_id' => $team->id,
        'tax_type' => 'percent',
        'tax_rate' => 10.00,
        'is_tax_active' => true,
    ]);

    $tax = $config->calculateTax($subtotal);

    expect($tax)->toBe(10000.0);
});

it('calculates nominal tax correctly', function () {
    $subtotal = 100000.0;
    $team = Team::factory()->create();
    $branch = Branch::factory()->create(['team_id' => $team->id]);
    $config = TaxServiceChargeConfiguration::factory()->create([
        'branch_id' => $branch->id,
        'team_id' => $team->id,
        'tax_type' => 'nominal',
        'tax_rate' => 5000.0,
        'is_tax_active' => true,
    ]);

    $tax = $config->calculateTax($subtotal);

    expect($tax)->toBe(5000.0);
});

it('returns zero tax when inactive', function () {
    $subtotal = 100000.0;
    $team = Team::factory()->create();
    $branch = Branch::factory()->create(['team_id' => $team->id]);
    $config = TaxServiceChargeConfiguration::factory()->create([
        'branch_id' => $branch->id,
        'team_id' => $team->id,
        'tax_type' => 'percent',
        'tax_rate' => 10.00,
        'is_tax_active' => false,
    ]);

    $tax = $config->calculateTax($subtotal);

    expect($tax)->toBe(0);
});

it('tax service charge service calculates totals correctly', function () {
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

    $service = new TaxServiceChargeService();
    $totals = $service->calculateTotals(100000.0, 0.0, $branch);

    expect($totals['subtotal'])->toBe(100000.0);
    expect($totals['discount_amount'])->toBe(0.0);
    expect($totals['tax_amount'])->toBe(10000.0);
    expect($totals['service_amount'])->toBe(5000.0);
    expect($totals['total_amount'])->toBe(115000.0);
});

it('qr order applies tax and service charge', function () {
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

    $category = MenuCategory::factory()->create(['branch_id' => $branch->id]);
    $item = MenuItem::factory()->create([
        'branch_id' => $branch->id,
        'category_id' => $category->id,
        'price' => 50000.00,
    ]);
    
    $table = DiningTable::factory()->create(['branch_id' => $branch->id]);

    $response = $this->post("/qr/{$table->qr_token}/orders", [
        'customer_name' => 'Test Customer',
        'items' => [
            [
                'menu_item_id' => $item->id,
                'quantity' => 2,
            ],
        ],
    ]);

    $response->assertRedirect();

    $order = $table->orders()->first();
    expect($order)->not->toBeNull();
    expect($order->subtotal)->toBe(100000.0);
    expect($order->tax_amount)->toBe(10000.0);
    expect($order->service_amount)->toBe(5000.0);
    expect($order->total_amount)->toBe(115000.0);
});
<?php

use App\Models\Branch;
use App\Models\DiningTable;
use App\Models\MenuItem;
use App\Models\MenuCategory;
use App\Models\Team;
use App\Models\TaxServiceChargeConfiguration;
use App\Services\TaxServiceChargeService;

it('calculates percentage tax correctly', function () {
    $subtotal = 100000.0;
    $team = Team::factory()->create();
    $branch = Branch::factory()->create(['team_id' => $team->id]);
    $config = TaxServiceChargeConfiguration::factory()->create([
        'branch_id' => $branch->id,
        'team_id' => $team->id,
        'tax_type' => 'percent',
        'tax_rate' => 10.00,
        'is_tax_active' => true,
    ]);

    $tax = $config->calculateTax($subtotal);

    expect($tax)->toBe(10000.0);
});

it('calculates nominal tax correctly', function () {
    $subtotal = 100000.0;
    $team = Team::factory()->create();
    $branch = Branch::factory()->create(['team_id' => $team->id]);
    $config = TaxServiceChargeConfiguration::factory()->create([
        'branch_id' => $branch->id,
        'team_id' => $team->id,
        'tax_type' => 'nominal',
        'tax_rate' => 5000.0,
        'is_tax_active' => true,
    ]);

    $tax = $config->calculateTax($subtotal);

    expect($tax)->toBe(5000.0);
});

it('returns zero tax when inactive', function () {
    $subtotal = 100000.0;
    $team = Team::factory()->create();
    $branch = Branch::factory()->create(['team_id' => $team->id]);
    $config = TaxServiceChargeConfiguration::factory()->create([
        'branch_id' => $branch->id,
        'team_id' => $team->id,
        'tax_type' => 'percent',
        'tax_rate' => 10.00,
        'is_tax_active' => false,
    ]);

    $tax = $config->calculateTax($subtotal);

    expect($tax)->toBe(0);
});

it('calculates percentage service charge correctly', function () {
    $subtotal = 100000.0;
    $team = Team::factory()->create();
    $branch = Branch::factory()->create(['team_id' => $team->id]);
    $config = TaxServiceChargeConfiguration::factory()->create([
        'branch_id' => $branch->id,
        'team_id' => $team->id,
        'service_charge_type' => 'percent',
        'service_charge_rate' => 5.00,
        'is_service_charge_active' => true,
    ]);

    $serviceCharge = $config->calculateServiceCharge($subtotal);

    expect($serviceCharge)->toBe(5000.0);
});

it('tax service charge service calculates full totals correctly', function () {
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

    $service = new TaxServiceChargeService();
    $totals = $service->calculateTotals(100000.0, 0.0, $branch);

    expect($totals['subtotal'])->toBe(100000.0);
    expect($totals['discount_amount'])->toBe(0.0);
    expect($totals['tax_amount'])->toBe(10000.0);
    expect($totals['service_amount'])->toBe(5000.0);
    expect($totals['total_amount'])->toBe(115000.0);
});

it('calculates totals with discount applied first', function () {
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

    $service = new TaxServiceChargeService();
    // Subtotal 100000, discount 10000, so taxable = 90000
    $totals = $service->calculateTotals(100000.0, 10000.0, $branch);

    expect($totals['subtotal'])->toBe(100000.0);
    expect($totals['discount_amount'])->toBe(10000.0);
    expect($totals['tax_amount'])->toBe(9000.0); // 10% of 90000
    expect($totals['service_amount'])->toBe(4500.0); // 5% of 90000
    expect($totals['total_amount'])->toBe(103500.0); // 100000 - 10000 + 9000 + 4500
});

it('qr order applies tax and service charge on creation', function () {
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

    $category = MenuCategory::factory()->create(['branch_id' => $branch->id]);
    $item = MenuItem::factory()->create([
        'branch_id' => $branch->id,
        'category_id' => $category->id,
        'price' => 50000.00,
    ]);
    
    $table = DiningTable::factory()->create(['branch_id' => $branch->id]);

    $response = $this->post("/qr/{$table->qr_token}/orders", [
        'customer_name' => 'Test Customer',
        'items' => [
            [
                'menu_item_id' => $item->id,
                'quantity' => 2,
            ],
        ],
    ]);

    $response->assertRedirect();

    $order = $table->orders()->first();
    expect($order)->not->toBeNull();
    expect($order->subtotal)->toBe(100000.0); // 2 x 50000
    expect($order->tax_amount)->toBe(10000.0); // 10% of 100000
    expect($order->service_amount)->toBe(5000.0); // 5% of 100000
    expect($order->total_amount)->toBe(115000.0);
});
<?php

use App\Models\Branch;
use App\Models\DiningTable;
use App\Models\MenuCategory;
use App\Models\MenuItem;
use App\Models\TaxServiceChargeConfiguration;
use App\Models\Team;
use App\Models\User;
use App\Services\TaxServiceChargeService;

it('can view tax and service charge settings', function () {
    $user = User::factory()->create();
    $team = $user->ownedTeams()->create([
        'name' => 'Test Restaurant',
        'slug' => 'test-restaurant',
    ]);

    $response = $this->actingAs($user)->get("/{$team->slug}/settings/tax-service-charge");
    $response->assertSuccessful();
});

it('creates default tax configuration for branch if not exists', function () {
    $user = User::factory()->create();
    $team = $user->ownedTeams()->create([
        'name' => 'Test Restaurant',
        'slug' => 'test-restaurant',
    ]);
    $branch = Branch::factory()->create(['team_id' => $team->id]);

    $this->actingAs($user)->get("/{$team->slug}/settings/tax-service-charge");

    $config = TaxServiceChargeConfiguration::query()
        ->where('branch_id', $branch->id)
        ->where('team_id', $team->id)
        ->first();

    expect($config)->not->toBeNull();
    expect($config->tax_type)->toBe('percent');
    expect($config->tax_rate)->toBe(10.00);
    expect($config->is_tax_active)->toBeTrue();
    expect($config->is_service_charge_active)->toBeFalse();
});

it('can update tax configuration', function () {
    $user = User::factory()->create();
    $team = $user->ownedTeams()->create([
        'name' => 'Test Restaurant',
        'slug' => 'test-restaurant',
    ]);
    $branch = Branch::factory()->create(['team_id' => $team->id]);
    $config = TaxServiceChargeConfiguration::factory()->create([
        'team_id' => $team->id,
        'branch_id' => $branch->id,
    ]);

    $response = $this->actingAs($user)->patch("/{$team->slug}/settings/tax-service-charge", [
        'id' => $config->id,
        'tax_type' => 'nominal',
        'tax_rate' => 50000,
        'service_charge_type' => 'percent',
        'service_charge_rate' => 5,
        'is_tax_active' => true,
        'is_service_charge_active' => true,
    ]);

    $response->assertRedirect();

    $config->refresh();
    expect($config->tax_type)->toBe('nominal');
    expect($config->tax_rate)->toBe(50000.0);
    expect($config->is_service_charge_active)->toBeTrue();
});

it('calculates percentage tax correctly', function () {
    $subtotal = 100000.0;
    $team = Team::factory()->create();
    $branch = Branch::factory()->create(['team_id' => $team->id]);
    $config = TaxServiceChargeConfiguration::factory()->create([
        'branch_id' => $branch->id,
        'team_id' => $team->id,
        'tax_type' => 'percent',
        'tax_rate' => 10.00,
        'is_tax_active' => true,
    ]);

    $tax = $config->calculateTax($subtotal);

    expect($tax)->toBe(10000.0);
});

it('calculates nominal tax correctly', function () {
    $subtotal = 100000.0;
    $team = Team::factory()->create();
    $branch = Branch::factory()->create(['team_id' => $team->id]);
    $config = TaxServiceChargeConfiguration::factory()->create([
        'branch_id' => $branch->id,
        'team_id' => $team->id,
        'tax_type' => 'nominal',
        'tax_rate' => 5000.0,
        'is_tax_active' => true,
    ]);

    $tax = $config->calculateTax($subtotal);

    expect($tax)->toBe(5000.0);
});

it('returns zero tax when inactive', function () {
    $subtotal = 100000.0;
    $team = Team::factory()->create();
    $branch = Branch::factory()->create(['team_id' => $team->id]);
    $config = TaxServiceChargeConfiguration::factory()->create([
        'branch_id' => $branch->id,
        'team_id' => $team->id,
        'tax_type' => 'percent',
        'tax_rate' => 10.00,
        'is_tax_active' => false,
    ]);

    $tax = $config->calculateTax($subtotal);

    expect($tax)->toBe(0);
});

it('tax service charge service calculates full totals correctly', function () {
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
    $totals = $service->calculateTotals(100000.0, 0.0, $branch);

    expect($totals['subtotal'])->toBe(100000.0);
    expect($totals['discount_amount'])->toBe(0.0);
    expect($totals['tax_amount'])->toBe(10000.0);
    expect($totals['service_amount'])->toBe(5000.0);
    expect($totals['total_amount'])->toBe(115000.0);
});

it('calculates totals with discount applied first', function () {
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
    // Subtotal 100000, discount 10000, so taxable = 90000
    $totals = $service->calculateTotals(100000.0, 10000.0, $branch);

    expect($totals['subtotal'])->toBe(100000.0);
    expect($totals['discount_amount'])->toBe(10000.0);
    expect($totals['tax_amount'])->toBe(9000.0); // 10% of 90000
    expect($totals['service_amount'])->toBe(4500.0); // 5% of 90000
    expect($totals['total_amount'])->toBe(103500.0); // 100000 - 10000 + 9000 + 4500
});

it('qr order applies tax and service charge on creation', function () {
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

    $category = MenuCategory::factory()->create(['branch_id' => $branch->id]);
    $item = MenuItem::factory()->create([
        'branch_id' => $branch->id,
        'category_id' => $category->id,
        'price' => 50000.00,
    ]);

    $table = DiningTable::factory()->create(['branch_id' => $branch->id]);

    $response = $this->post("/qr/{$table->qr_token}/orders", [
        'customer_name' => 'Test Customer',
        'items' => [
            [
                'menu_item_id' => $item->id,
                'quantity' => 2,
            ],
        ],
    ]);

    $response->assertRedirect();

    $order = $table->orders()->first();
    expect($order)->not->toBeNull();
    expect($order->subtotal)->toBe(100000.0); // 2 x 50000
    expect($order->tax_amount)->toBe(10000.0); // 10% of 100000
    expect($order->service_amount)->toBe(5000.0); // 5% of 100000
    expect($order->total_amount)->toBe(115000.0);
});
