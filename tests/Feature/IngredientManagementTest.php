<?php

use App\Enums\StockTransactionType;
use App\Models\Branch;
use App\Models\Ingredient;
use App\Models\Supplier;
use App\Models\User;
use Inertia\Testing\AssertableInertia;

it('allows an owner to open the stock transaction page for their branch', function () {
    $owner = User::factory()->create();
    $branch = Branch::factory()->create([
        'user_id' => $owner->id,
    ]);

    $this->actingAs($owner)
        ->get(route('supply-chain.stock-transactions.index', ['branch_id' => $branch->id]))
        ->assertOk()
        ->assertInertia(fn (AssertableInertia $page) => $page
            ->component('supply-chain/stock-transactions/index')
            ->where('selectedBranchId', $branch->id)
        );
});

it('records initial stock and manual adjustments for ingredients through the ledger service', function () {
    $owner = User::factory()->create();
    $branch = Branch::factory()->create([
        'user_id' => $owner->id,
    ]);
    $supplier = Supplier::factory()->create([
        'user_id' => $owner->id,
        'branch_id' => $branch->id,
    ]);

    $this->actingAs($owner);

    $this->post(route('supply-chain.ingredients.store'), [
        'branch_id' => $branch->id,
        'supplier_id' => $supplier->id,
        'name' => 'Ayam Fillet',
        'sku' => 'ING-AYAM-01',
        'unit' => 'kg',
        'unit_cost' => 45000,
        'min_stock_level' => 2,
        'reorder_quantity' => 5,
        'expiry_tracking' => false,
        'is_active' => true,
        'initial_stock_quantity' => 12.5,
    ])->assertRedirect(route('supply-chain.ingredients.index', ['branch_id' => $branch->id]));

    /** @var Ingredient $ingredient */
    $ingredient = Ingredient::query()->firstOrFail();

    expect((float) $ingredient->stock_quantity)->toBe(12.5);

    $this->assertDatabaseHas('stock_transactions', [
        'ingredient_id' => $ingredient->id,
        'type' => StockTransactionType::ManualAdjust->value,
        'quantity_after' => 12.5,
    ]);

    $this->post(route('supply-chain.ingredients.adjust-stock', $ingredient), [
        'quantity_change' => -1.25,
        'notes' => 'Koreksi stok sore',
    ])->assertRedirect(route('supply-chain.ingredients.index', ['branch_id' => $branch->id]));

    expect((float) $ingredient->fresh()->stock_quantity)->toBe(11.25);

    $this->assertDatabaseHas('stock_transactions', [
        'ingredient_id' => $ingredient->id,
        'type' => StockTransactionType::ManualAdjust->value,
        'quantity_change' => -1.25,
        'quantity_after' => 11.25,
    ]);
});
