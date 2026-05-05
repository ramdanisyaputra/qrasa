<?php

use App\Enums\OrderSource;
use App\Enums\OrderStatus;
use App\Enums\StockTransactionType;
use App\Models\Branch;
use App\Models\DiningTable;
use App\Models\Ingredient;
use App\Models\MenuCategory;
use App\Models\MenuItem;
use App\Models\Order;
use App\Models\OrderItem;
use App\Models\Payment;
use App\Models\PromoVoucher;
use App\Models\Recipe;
use App\Models\StockTransaction;
use App\Models\Supplier;
use App\Models\TaxServiceChargeConfiguration;
use App\Models\User;
use App\Support\OwnerAssistantContextBuilder;
use Carbon\CarbonInterface;
use Database\Seeders\RolePermissionSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Schema;

uses(RefreshDatabase::class);

test('owner assistant context follows the selected branch and includes current qrasa modules', function () {
    /** @var User $user */
    $user = User::factory()->create();

    /** @var Branch $branchA */
    $branchA = Branch::factory()->create([
        'user_id' => $user->id,
        'name' => 'QRasa Alpha',
        'slug' => 'qrasa-alpha',
    ]);

    /** @var Branch $branchB */
    $branchB = Branch::factory()->create([
        'user_id' => $user->id,
        'name' => 'QRasa Beta',
        'slug' => 'qrasa-beta',
    ]);

    DiningTable::factory()->create([
        'branch_id' => $branchA->id,
        'code' => 'A-01',
        'status' => 'available',
    ]);

    DiningTable::factory()->create([
        'branch_id' => $branchB->id,
        'code' => 'B-01',
        'status' => 'occupied',
    ]);

    DiningTable::factory()->create([
        'branch_id' => $branchB->id,
        'code' => 'B-02',
        'status' => 'reserved',
    ]);

    $branchAOrder = createAssistantOrder(
        branch: $branchA,
        orderNumber: 'ORD-AI-A1',
        status: OrderStatus::Completed,
        channel: 'qr',
        orderSource: OrderSource::QrMenu,
        totalAmount: 90000,
        placedAt: now()->subHours(4),
        paidAt: now()->subHours(3),
    );

    Payment::query()->create([
        'order_id' => $branchAOrder->id,
        'method' => 'cash',
        'provider' => null,
        'status' => 'paid',
        'reference' => 'PAY-AI-A1',
        'amount' => 90000,
        'paid_at' => now()->subHours(3),
    ]);

    $branchBIncoming = createAssistantOrder(
        branch: $branchB,
        orderNumber: 'ORD-AI-B1',
        status: OrderStatus::Confirmed,
        channel: 'cashier',
        orderSource: OrderSource::Manual,
        totalAmount: 80000,
        placedAt: now()->subHours(2),
    );

    OrderItem::query()->create([
        'order_id' => $branchBIncoming->id,
        'menu_item_id' => null,
        'item_name' => 'Es Teh',
        'quantity' => 1,
        'unit_price' => 10000,
        'line_subtotal' => 10000,
        'notes' => null,
    ]);

    $branchBPaid = createAssistantOrder(
        branch: $branchB,
        orderNumber: 'ORD-AI-B2',
        status: OrderStatus::Completed,
        channel: 'cashier',
        orderSource: OrderSource::Gojek,
        totalAmount: 125000,
        placedAt: now()->subHours(6),
        paidAt: now()->subHours(5),
    );

    Payment::query()->create([
        'order_id' => $branchBPaid->id,
        'method' => 'qris',
        'provider' => null,
        'status' => 'paid',
        'reference' => 'PAY-AI-B2',
        'amount' => 125000,
        'paid_at' => now()->subHours(5),
    ]);

    /** @var MenuCategory $category */
    $category = MenuCategory::factory()->create([
        'branch_id' => $branchB->id,
        'name' => 'Makanan Utama',
    ]);

    /** @var MenuItem $menuItem */
    $menuItem = MenuItem::factory()->create([
        'branch_id' => $branchB->id,
        'menu_category_id' => $category->id,
        'name' => 'Ayam Geprek',
        'track_inventory' => true,
        'stock_quantity' => 0,
        'is_available' => false,
        'stock_reset_frequency' => 'daily',
        'stock_reset_quantity' => 15,
        'customization_options' => [['name' => 'Level Pedas']],
    ]);

    /** @var Supplier $supplier */
    $supplier = Supplier::factory()->create([
        'user_id' => $user->id,
        'branch_id' => $branchB->id,
        'name' => 'Supplier Beta',
    ]);

    /** @var Ingredient $ingredient */
    $ingredient = Ingredient::factory()->create([
        'user_id' => $user->id,
        'branch_id' => $branchB->id,
        'supplier_id' => $supplier->id,
        'name' => 'Ayam Fillet',
        'unit' => 'kg',
        'unit_cost' => 45000,
        'stock_quantity' => 2,
        'min_stock_level' => 5,
        'reorder_quantity' => 8,
    ]);

    Recipe::factory()->create([
        'branch_id' => $branchB->id,
        'menu_item_id' => $menuItem->id,
        'yield_quantity' => 1,
    ]);

    StockTransaction::query()->create([
        'user_id' => $user->id,
        'branch_id' => $branchB->id,
        'ingredient_id' => $ingredient->id,
        'type' => StockTransactionType::OrderDeduction->value,
        'reference_type' => Order::class,
        'reference_id' => $branchBPaid->id,
        'quantity_before' => 3,
        'quantity_change' => -1,
        'quantity_after' => 2,
        'unit_cost' => 45000,
        'notes' => 'Deducted from completed order',
        'created_by' => $user->id,
        'created_at' => now()->subHours(5),
    ]);

    TaxServiceChargeConfiguration::factory()->create([
        'branch_id' => $branchB->id,
        'tax_rate' => 10,
        'service_charge_rate' => 5,
        'is_tax_active' => true,
        'is_service_charge_active' => true,
    ]);

    if (Schema::hasColumn('promo_vouchers', 'user_id')) {
        PromoVoucher::factory()->create([
            'user_id' => $user->id,
            'code' => 'PROMOBETA',
            'name' => 'Promo Beta',
            'usage_count' => 7,
            'valid_from' => now()->subDay(),
            'valid_until' => now()->addDays(5),
            'is_active' => true,
        ]);
    }

    $context = app(OwnerAssistantContextBuilder::class)->build(
        user: $user,
        period: '7d',
        branchId: $branchB->id,
        includeAllBranches: false,
    );

    $orderSources = collect(data_get($context, 'sales_report.order_source_breakdown'))
        ->pluck('order_source')
        ->all();
    $tableCodes = collect(data_get($context, 'dining_tables.tables'))
        ->pluck('code')
        ->all();
    $categoryNames = collect(data_get($context, 'menu.category_catalog'))
        ->pluck('name')
        ->all();
    $menuItemNames = collect(data_get($context, 'menu.item_catalog'))
        ->pluck('name')
        ->all();
    $promoCodes = collect(data_get($context, 'promos.promo_catalog'))
        ->pluck('code')
        ->all();
    $supplySupplierNames = collect(data_get($context, 'supply_chain.supplier_catalog'))
        ->pluck('name')
        ->all();
    $supplyIngredientNames = collect(data_get($context, 'supply_chain.ingredient_catalog'))
        ->pluck('name')
        ->all();
    $supplyRecipeMenuIds = collect(data_get($context, 'supply_chain.recipe_catalog'))
        ->pluck('menu_item_id')
        ->all();
    $contextJson = json_encode($context, JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE) ?: '';

    expect(data_get($context, 'scope.selected_branch.id'))->toBe($branchB->id)
        ->and(data_get($context, 'scope.label'))->toBe('QRasa Beta')
        ->and(data_get($context, 'period.label'))->toBe('Last 7 days')
        ->and(data_get($context, 'dashboard.window.label'))->toBe('Today + last 7 days + last 12 hours')
        ->and(data_get($context, 'dashboard.summary.incoming_orders'))->toBe(1)
        ->and(data_get($context, 'dashboard.summary.active_tables'))->toBe(1)
        ->and(data_get($context, 'payments.summary.paid_amount'))->toBe(125000.0)
        ->and(data_get($context, 'sales_report.summary.gross_revenue'))->toBe(125000.0)
        ->and(data_get($context, 'menu.summary.out_of_stock_items'))->toBe(1)
        ->and(data_get($context, 'tax_service_charge.branches.0.branch_id'))->toBe($branchB->id)
        ->and(data_get($context, 'supply_chain.summary.low_stock_count'))->toBe(1)
        ->and(data_get($context, 'feature_catalog.tenancy_model'))
        ->toContain('legacy current_team/team route is no longer');

    expect($contextJson)
        ->not->toContain('Data belum tersedia')
        ->not->toContain('Hari ini + 7 hari')
        ->not->toContain('Semua cabang owner')
        ->not->toContain('Kasir')
        ->not->toContain('Tunai');

    expect($orderSources)->toContain('gojek');
    expect($tableCodes)
        ->toContain('B-01')
        ->toContain('B-02')
        ->not->toContain('A-01');
    expect($categoryNames)->toContain('Makanan Utama');
    expect($menuItemNames)->toContain('Ayam Geprek');
    expect($supplySupplierNames)->toContain('Supplier Beta');
    expect($supplyIngredientNames)->toContain('Ayam Fillet');
    expect($supplyRecipeMenuIds)->toContain($menuItem->id);

    if (Schema::hasColumn('promo_vouchers', 'user_id')) {
        expect(data_get($context, 'promos.summary.active_promos'))->toBe(1)
            ->and($promoCodes)->toContain('PROMOBETA');
    } else {
        expect(data_get($context, 'promos.available'))->toBeFalse()
            ->and(implode(' ', data_get($context, 'notes', [])))
            ->toContain('Promo data cannot be included in AI context yet');
    }
});

test('owner assistant context does not leak other tenants even when user has owner role', function () {
    $this->seed(RolePermissionSeeder::class);

    /** @var User $owner */
    $owner = User::factory()->create();
    $owner->assignRole('owner');

    /** @var User $otherOwner */
    $otherOwner = User::factory()->create();
    $otherOwner->assignRole('owner');

    /** @var Branch $branchA */
    $branchA = Branch::factory()->create([
        'user_id' => $owner->id,
        'name' => 'Owner Branch A',
        'slug' => 'owner-branch-a',
    ]);

    /** @var Branch $branchB */
    $branchB = Branch::factory()->create([
        'user_id' => $owner->id,
        'name' => 'Owner Branch B',
        'slug' => 'owner-branch-b',
    ]);

    /** @var Branch $otherBranch */
    $otherBranch = Branch::factory()->create([
        'user_id' => $otherOwner->id,
        'name' => 'Outsider Branch',
        'slug' => 'outsider-branch',
    ]);

    DiningTable::factory()->create([
        'branch_id' => $otherBranch->id,
        'code' => 'LEAK-TABLE',
    ]);

    createAssistantOrder(
        branch: $branchA,
        orderNumber: 'ORD-SAFE-A1',
        status: OrderStatus::Completed,
        channel: 'qr',
        orderSource: OrderSource::QrMenu,
        totalAmount: 55000,
        placedAt: now()->subHours(3),
        paidAt: now()->subHours(2),
    );

    createAssistantOrder(
        branch: $otherBranch,
        orderNumber: 'ORD-LEAK-01',
        status: OrderStatus::Completed,
        channel: 'cashier',
        orderSource: OrderSource::Manual,
        totalAmount: 99000,
        placedAt: now()->subHours(3),
        paidAt: now()->subHours(2),
    );

    $context = app(OwnerAssistantContextBuilder::class)->build(
        user: $owner,
        period: '7d',
        branchId: null,
        includeAllBranches: true,
    );

    $accessibleBranchNames = collect(data_get($context, 'scope.accessible_branches'))
        ->pluck('name')
        ->all();

    $comparisonBranchNames = collect(data_get($context, 'sales_report.branch_comparison'))
        ->pluck('branch_name')
        ->all();

    $tableCodes = collect(data_get($context, 'dining_tables.tables'))
        ->pluck('code')
        ->all();

    expect($accessibleBranchNames)->toContain('Owner Branch A')
        ->and($accessibleBranchNames)->toContain('Owner Branch B')
        ->and($accessibleBranchNames)->not->toContain('Outsider Branch')
        ->and(data_get($context, 'scope.mode'))->toBe('all_accessible_branches')
        ->and(data_get($context, 'sales_report.summary.total_orders'))->toBe(1)
        ->and($comparisonBranchNames)->not->toContain('Outsider Branch')
        ->and($tableCodes)->not->toContain('LEAK-TABLE');
});

function createAssistantOrder(
    Branch $branch,
    string $orderNumber,
    OrderStatus $status,
    string $channel,
    OrderSource $orderSource,
    int $totalAmount,
    CarbonInterface $placedAt,
    ?CarbonInterface $paidAt = null,
): Order {
    $order = Order::query()->create([
        'branch_id' => $branch->id,
        'dining_table_id' => null,
        'order_number' => $orderNumber,
        'channel' => $channel,
        'order_source' => $orderSource->value,
        'customer_name' => 'Guest',
        'customer_phone' => '081234567890',
        'notes' => null,
        'status' => $status->value,
        'subtotal' => $totalAmount,
        'tax_amount' => 0,
        'service_amount' => 0,
        'discount_amount' => 0,
        'total_amount' => $totalAmount,
        'placed_at' => $placedAt,
        'paid_at' => $paidAt,
    ]);

    $order->forceFill([
        'created_at' => $placedAt,
        'updated_at' => $paidAt ?? $placedAt,
    ])->save();

    OrderItem::query()->create([
        'order_id' => $order->id,
        'menu_item_id' => null,
        'item_name' => 'Nasi Goreng',
        'quantity' => 2,
        'unit_price' => $totalAmount / 2,
        'line_subtotal' => $totalAmount,
        'notes' => null,
    ]);

    return $order->refresh();
}
