<?php

use App\Enums\StockTransactionType;
use App\Models\Branch;
use App\Models\Ingredient;
use App\Models\Supplier;
use App\Models\User;
use Illuminate\Http\UploadedFile;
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
    ])->assertRedirect(route('supply-chain.ingredients.index', ['branch' => $branch->slug]));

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
    ])->assertRedirect(route('supply-chain.ingredients.index', ['branch' => $branch->slug]));

    expect((float) $ingredient->fresh()->stock_quantity)->toBe(11.25);

    $this->assertDatabaseHas('stock_transactions', [
        'ingredient_id' => $ingredient->id,
        'type' => StockTransactionType::ManualAdjust->value,
        'quantity_change' => -1.25,
        'quantity_after' => 11.25,
    ]);
});

it('imports ingredients into the selected branch and records stock ledger changes', function () {
    $owner = User::factory()->create();
    $branch = Branch::factory()->create([
        'user_id' => $owner->id,
    ]);
    $supplier = Supplier::factory()->create([
        'user_id' => $owner->id,
        'branch_id' => $branch->id,
        'name' => 'Fresh Farm',
    ]);
    $existingIngredient = Ingredient::factory()->create([
        'user_id' => $owner->id,
        'branch_id' => $branch->id,
        'supplier_id' => $supplier->id,
        'name' => 'Ayam Fillet',
        'sku' => 'ING-AYAM',
        'unit' => 'kg',
        'unit_cost' => 42000,
        'stock_quantity' => 5,
        'min_stock_level' => 1,
        'reorder_quantity' => 4,
        'expiry_tracking' => false,
    ]);
    $file = UploadedFile::fake()->createWithContent('ingredients.csv', implode("\n", [
        'name,sku,unit,unit_cost,stock_quantity,min_stock_level,reorder_quantity,supplier,is_active,expiry_tracking',
        'Beras Premium,ING-BERAS,kg,12000,25,5,20,Fresh Farm,true,false',
        'Ayam Fillet Updated,ING-AYAM,kg,45000,8,2,5,Fresh Farm,true,true',
    ]));

    $this->actingAs($owner)
        ->post(route('supply-chain.ingredients.import'), [
            'branch_id' => $branch->id,
            'file' => $file,
        ])
        ->assertRedirect(route('supply-chain.ingredients.index', ['branch' => $branch->slug]));

    expect(Ingredient::query()->where('branch_id', $branch->id)->count())->toBe(2);

    /** @var Ingredient $createdIngredient */
    $createdIngredient = Ingredient::query()->where('sku', 'ING-BERAS')->firstOrFail();

    expect($createdIngredient->name)->toBe('Beras Premium')
        ->and((float) $createdIngredient->stock_quantity)->toBe(25.0)
        ->and((float) $createdIngredient->unit_cost)->toBe(12000.0)
        ->and((int) $createdIngredient->supplier_id)->toBe((int) $supplier->id);

    /** @var Ingredient $updatedIngredient */
    $updatedIngredient = $existingIngredient->fresh();

    expect($updatedIngredient->name)->toBe('Ayam Fillet Updated')
        ->and((float) $updatedIngredient->stock_quantity)->toBe(8.0)
        ->and((float) $updatedIngredient->unit_cost)->toBe(45000.0)
        ->and($updatedIngredient->expiry_tracking)->toBeTrue();

    $this->assertDatabaseHas('stock_transactions', [
        'ingredient_id' => $createdIngredient->id,
        'type' => StockTransactionType::ManualAdjust->value,
        'quantity_before' => 0,
        'quantity_change' => 25,
        'quantity_after' => 25,
    ]);
    $this->assertDatabaseHas('stock_transactions', [
        'ingredient_id' => $existingIngredient->id,
        'type' => StockTransactionType::ManualAdjust->value,
        'quantity_before' => 5,
        'quantity_change' => 3,
        'quantity_after' => 8,
    ]);
});

it('rejects ingredient imports for branches without supply chain access', function () {
    $owner = User::factory()->create();
    $branch = Branch::factory()->create([
        'user_id' => $owner->id,
    ]);
    $unauthorizedUser = User::factory()->create();
    $file = UploadedFile::fake()->createWithContent('ingredients.csv', implode("\n", [
        'name,unit',
        'Gula,kg',
    ]));

    $this->actingAs($unauthorizedUser)
        ->post(route('supply-chain.ingredients.import'), [
            'branch_id' => $branch->id,
            'file' => $file,
        ])
        ->assertForbidden();

    expect(Ingredient::query()->count())->toBe(0);
});
