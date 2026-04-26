<?php

use App\Enums\OrderStatus;
use App\Enums\StockTransactionType;
use App\Models\Branch;
use App\Models\Ingredient;
use App\Models\MenuCategory;
use App\Models\MenuItem;
use App\Models\Order;
use App\Models\Recipe;
use App\Models\StockTransaction;
use App\Models\Supplier;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Inertia\Testing\AssertableInertia;
use PhpOffice\PhpSpreadsheet\IOFactory;
use Symfony\Component\HttpFoundation\BinaryFileResponse;

uses(RefreshDatabase::class);

test('owner can view supply chain report page with owner-ready metrics', function () {
    /** @var User $owner */
    $owner = User::factory()->create();
    /** @var Branch $branch */
    $branch = Branch::factory()->create([
        'user_id' => $owner->id,
        'name' => 'QRasa Pantry',
    ]);
    /** @var Supplier $supplier */
    $supplier = Supplier::factory()->create([
        'user_id' => $owner->id,
        'branch_id' => $branch->id,
        'name' => 'Supplier Ayam Nusantara',
        'is_active' => true,
    ]);
    /** @var Ingredient $ingredient */
    $ingredient = Ingredient::factory()->create([
        'user_id' => $owner->id,
        'branch_id' => $branch->id,
        'supplier_id' => $supplier->id,
        'name' => 'Ayam Fillet',
        'unit' => 'kg',
        'unit_cost' => 12000,
        'stock_quantity' => 2,
        'min_stock_level' => 5,
        'reorder_quantity' => 8,
        'is_active' => true,
    ]);
    /** @var Ingredient $secondIngredient */
    $secondIngredient = Ingredient::factory()->create([
        'user_id' => $owner->id,
        'branch_id' => $branch->id,
        'supplier_id' => $supplier->id,
        'name' => 'Minyak Goreng',
        'unit' => 'liter',
        'unit_cost' => 5000,
        'stock_quantity' => 20,
        'min_stock_level' => 3,
        'reorder_quantity' => 5,
        'is_active' => true,
    ]);
    /** @var MenuCategory $category */
    $category = MenuCategory::factory()->create([
        'branch_id' => $branch->id,
    ]);
    /** @var MenuItem $menuItem */
    $menuItem = MenuItem::factory()->create([
        'branch_id' => $branch->id,
        'menu_category_id' => $category->id,
        'name' => 'Ayam Sambal Matah',
        'is_available' => true,
    ]);

    Recipe::query()->create([
        'branch_id' => $branch->id,
        'menu_item_id' => $menuItem->id,
        'yield_quantity' => 1,
        'notes' => 'Resep standar',
    ]);

    /** @var Order $order */
    $order = Order::query()->create([
        'branch_id' => $branch->id,
        'dining_table_id' => null,
        'order_number' => 'ORD-SC-0001',
        'channel' => 'cashier',
        'customer_name' => 'Owner Test',
        'status' => OrderStatus::Completed->value,
        'subtotal' => 50000,
        'tax_amount' => 0,
        'service_amount' => 0,
        'discount_amount' => 0,
        'total_amount' => 50000,
        'placed_at' => now()->subDay(),
        'paid_at' => now()->subDay(),
    ]);

    StockTransaction::query()->create([
        'user_id' => $owner->id,
        'branch_id' => $branch->id,
        'ingredient_id' => $ingredient->id,
        'type' => StockTransactionType::ManualAdjust->value,
        'reference_type' => null,
        'reference_id' => null,
        'quantity_before' => 0,
        'quantity_change' => 10,
        'quantity_after' => 10,
        'unit_cost' => 12000,
        'notes' => 'Pembelian pagi',
        'created_by' => $owner->id,
        'created_at' => now()->subDay(),
    ]);

    StockTransaction::query()->create([
        'user_id' => $owner->id,
        'branch_id' => $branch->id,
        'ingredient_id' => $ingredient->id,
        'type' => StockTransactionType::OrderDeduction->value,
        'reference_type' => $order->getMorphClass(),
        'reference_id' => $order->id,
        'quantity_before' => 10,
        'quantity_change' => -8,
        'quantity_after' => 2,
        'unit_cost' => 12000,
        'notes' => 'Pemakaian order',
        'created_by' => null,
        'created_at' => now()->subHours(4),
    ]);

    StockTransaction::query()->create([
        'user_id' => $owner->id,
        'branch_id' => $branch->id,
        'ingredient_id' => $secondIngredient->id,
        'type' => StockTransactionType::PurchaseIn->value,
        'reference_type' => null,
        'reference_id' => null,
        'quantity_before' => 0,
        'quantity_change' => 20,
        'quantity_after' => 20,
        'unit_cost' => 5000,
        'notes' => 'Stock awal',
        'created_by' => $owner->id,
        'created_at' => now()->subHours(3),
    ]);

    $this->actingAs($owner)
        ->get(route('supply-chain.reports.index', [
            'branch_id' => $branch->id,
            'date_from' => now()->subDays(2)->toDateString(),
            'date_to' => now()->toDateString(),
        ]))
        ->assertOk()
        ->assertInertia(fn (AssertableInertia $page) => $page
            ->component('supply-chain/reports/index')
            ->where('filters.branch_id', $branch->id)
            ->where('summary.low_stock_count', 1)
            ->where('summary.active_suppliers', 1)
            ->where('summary.configured_recipes', 1)
            ->where('topUsageIngredients.0.ingredient_name', 'Ayam Fillet')
            ->where('lowStockItems.0.ingredient_name', 'Ayam Fillet')
            ->where('supplierOverview.0.supplier_name', 'Supplier Ayam Nusantara')
        );
});

test('owner can export supply chain report workbook', function () {
    /** @var User $owner */
    $owner = User::factory()->create();
    /** @var Branch $branch */
    $branch = Branch::factory()->create([
        'user_id' => $owner->id,
        'name' => 'QRasa Export Supply',
    ]);
    /** @var Supplier $supplier */
    $supplier = Supplier::factory()->create([
        'user_id' => $owner->id,
        'branch_id' => $branch->id,
        'name' => 'Supplier Tepung',
    ]);
    /** @var Ingredient $ingredient */
    $ingredient = Ingredient::factory()->create([
        'user_id' => $owner->id,
        'branch_id' => $branch->id,
        'supplier_id' => $supplier->id,
        'name' => 'Tepung',
        'unit' => 'kg',
        'unit_cost' => 9000,
        'stock_quantity' => 4,
        'min_stock_level' => 6,
        'reorder_quantity' => 10,
        'is_active' => true,
    ]);

    StockTransaction::query()->create([
        'user_id' => $owner->id,
        'branch_id' => $branch->id,
        'ingredient_id' => $ingredient->id,
        'type' => StockTransactionType::ManualAdjust->value,
        'reference_type' => null,
        'reference_id' => null,
        'quantity_before' => 0,
        'quantity_change' => 4,
        'quantity_after' => 4,
        'unit_cost' => 9000,
        'notes' => 'Stock awal',
        'created_by' => $owner->id,
        'created_at' => now()->subHours(5),
    ]);

    $response = $this->actingAs($owner)
        ->get(route('supply-chain.reports.export', [
            'branch_id' => $branch->id,
            'date_from' => now()->subDays(2)->toDateString(),
            'date_to' => now()->toDateString(),
        ]));

    $response->assertOk();
    $response->assertDownload('laporan-supply-chain-qrasa-export-supply-'.now()->subDays(2)->toDateString().'-sampai-'.now()->toDateString().'.xlsx');

    $binaryResponse = $response->baseResponse;
    expect($binaryResponse)->toBeInstanceOf(BinaryFileResponse::class);

    /** @var BinaryFileResponse $binaryResponse */
    $spreadsheet = IOFactory::load($binaryResponse->getFile()->getPathname());

    expect($spreadsheet->getSheetNames())
        ->toContain('Ringkasan SC')
        ->toContain('Low Stock')
        ->toContain('Ledger Stok');

    expect($spreadsheet->getSheetByName('Ringkasan SC')?->getCell('A1')->getValue())
        ->toBe('Laporan Supply Chain QRasa');
});

test('branch member without supply chain access cannot open supply chain report', function () {
    /** @var User $owner */
    $owner = User::factory()->create();
    /** @var User $member */
    $member = User::factory()->create();
    /** @var Branch $branch */
    $branch = Branch::factory()->create(['user_id' => $owner->id]);

    $member->branches()->delete();

    $role = $branch->roles()->create([
        'name' => 'staff',
        'description' => 'Staff without supply chain access',
    ]);

    $branch->members()->attach($member->id, [
        'branch_role_id' => $role->id,
    ]);

    $this->actingAs($member)
        ->get(route('supply-chain.reports.index', ['branch_id' => $branch->id]))
        ->assertForbidden();
});
