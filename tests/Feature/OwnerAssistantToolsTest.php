<?php

use App\Ai\Tools\QrasaCrudTool;
use App\Ai\Tools\QrasaReportTool;
use App\Ai\Tools\QrasaSupplyChainTool;
use App\Enums\OrderStatus;
use App\Enums\StockTransactionType;
use App\Models\Branch;
use App\Models\DiningTable;
use App\Models\Ingredient;
use App\Models\MenuCategory;
use App\Models\MenuItem;
use App\Models\Order;
use App\Models\Payment;
use App\Models\PromoVoucher;
use App\Models\Supplier;
use App\Models\User;
use App\Services\OwnerAssistant\QrasaCrudOperator;
use App\Services\OwnerAssistant\QrasaSupplyChainOperator;
use Illuminate\JsonSchema\JsonSchemaTypeFactory;
use Illuminate\Support\Str;
use Laravel\Ai\ObjectSchema;
use Laravel\Ai\Tools\Request as ToolRequest;

test('owner assistant tool schemas are compatible with openai strict tools', function () {
    $owner = User::factory()->create();
    $factory = new JsonSchemaTypeFactory;

    foreach ([new QrasaCrudTool($owner), new QrasaSupplyChainTool($owner), new QrasaReportTool($owner)] as $tool) {
        $schema = (new ObjectSchema($tool->schema($factory)))->toSchema();

        assertOpenAiStrictSchema([
            'type' => 'object',
            'properties' => $schema['properties'] ?? [],
            'required' => $schema['required'] ?? [],
            'additionalProperties' => false,
        ]);
    }
});

test('owner assistant can manage supply chain data with clarification-safe tool actions', function () {
    $owner = User::factory()->create();
    $branch = $owner->branches()->firstOrFail();
    $category = MenuCategory::factory()->create(['branch_id' => $branch->id]);
    $menuItem = MenuItem::factory()->create([
        'branch_id' => $branch->id,
        'menu_category_id' => $category->id,
        'name' => 'AI Nasi Goreng',
    ]);
    $operator = new QrasaSupplyChainOperator($owner);

    $supplierResult = $operator->handle([
        'action' => 'create',
        'resource' => 'supplier',
        'branch_id' => $branch->id,
        'name' => 'AI Supplier Segar',
        'contact_person' => 'Dina',
        'payment_terms' => 'net_14',
    ]);

    expect($supplierResult['ok'])->toBeTrue();
    $this->assertDatabaseHas('suppliers', [
        'user_id' => $owner->id,
        'branch_id' => $branch->id,
        'name' => 'AI Supplier Segar',
    ]);

    $ingredientResult = $operator->handle([
        'action' => 'create',
        'resource' => 'ingredient',
        'branch_id' => $branch->id,
        'supplier_id' => $supplierResult['id'],
        'name' => 'AI Ayam Fillet',
        'sku' => 'AI-AYAM',
        'unit' => 'kg',
        'unit_cost' => 45000,
        'min_stock_level' => 2,
        'reorder_quantity' => 5,
        'initial_stock_quantity' => 12.5,
    ]);

    expect($ingredientResult['ok'])->toBeTrue();
    $this->assertDatabaseHas('ingredients', [
        'user_id' => $owner->id,
        'branch_id' => $branch->id,
        'supplier_id' => $supplierResult['id'],
        'name' => 'AI Ayam Fillet',
        'stock_quantity' => 12.5,
    ]);
    $this->assertDatabaseHas('stock_transactions', [
        'ingredient_id' => $ingredientResult['id'],
        'type' => StockTransactionType::ManualAdjust->value,
        'quantity_after' => 12.5,
    ]);

    $recipeResult = $operator->handle([
        'action' => 'create',
        'resource' => 'recipe',
        'branch_id' => $branch->id,
        'menu_item_id' => $menuItem->id,
        'yield_quantity' => 1,
        'recipe_ingredients' => [
            [
                'ingredient_id' => $ingredientResult['id'],
                'quantity' => 0.15,
                'unit' => 'kg',
                'conversion_factor' => 1,
                'waste_factor' => 0.05,
            ],
        ],
    ]);

    expect($recipeResult['ok'])->toBeTrue();
    $this->assertDatabaseHas('recipes', [
        'menu_item_id' => $menuItem->id,
        'branch_id' => $branch->id,
    ]);
    $this->assertDatabaseHas('recipe_ingredients', [
        'ingredient_id' => $ingredientResult['id'],
        'quantity' => 0.15,
    ]);

    $adjustmentResult = $operator->handle([
        'action' => 'create',
        'resource' => 'stock_adjustment',
        'branch_id' => $branch->id,
        'ingredient_id' => $ingredientResult['id'],
        'quantity_change' => -1.25,
        'notes' => 'Koreksi AI test',
    ]);

    expect($adjustmentResult['ok'])->toBeTrue()
        ->and($adjustmentResult['details']['quantity_after'])->toBe(11.25);

    $reportResult = $operator->handle([
        'action' => 'report',
        'resource' => 'report',
        'branch_id' => $branch->id,
        'period' => '7d',
        'chart' => 'stock_value',
    ]);

    expect($reportResult['ok'])->toBeTrue()
        ->and($reportResult['summary']['total_ingredients'])->toBe(1)
        ->and($reportResult['chart']['type'])->toBe('bar')
        ->and($reportResult['chart_block'])->toContain('```qrasa-chart');
});

test('owner assistant supply chain tool asks when required data is ambiguous and blocks other tenants', function () {
    $owner = User::factory()->create();
    $otherOwner = User::factory()->create();
    $branch = $owner->branches()->firstOrFail();
    Branch::factory()->create(['user_id' => $owner->id]);
    $otherBranch = $otherOwner->branches()->firstOrFail();
    $foreignSupplier = Supplier::factory()->create([
        'user_id' => $otherOwner->id,
        'branch_id' => $otherBranch->id,
    ]);
    $foreignIngredient = Ingredient::factory()->create([
        'user_id' => $otherOwner->id,
        'branch_id' => $otherBranch->id,
        'supplier_id' => $foreignSupplier->id,
        'name' => 'Foreign Beef',
    ]);
    $operator = new QrasaSupplyChainOperator($owner);

    $missingBranch = $operator->handle([
        'action' => 'create',
        'resource' => 'supplier',
        'name' => 'Need Branch Supplier',
    ]);
    $foreignUpdate = $operator->handle([
        'action' => 'update',
        'resource' => 'ingredient',
        'id' => $foreignIngredient->id,
        'unit_cost' => 1000,
    ]);

    expect($missingBranch['ok'])->toBeFalse()
        ->and($missingBranch['needs_clarification'])->toBeTrue()
        ->and($foreignUpdate['ok'])->toBeFalse()
        ->and($foreignUpdate['forbidden'])->toBeTrue();

    expect($foreignIngredient->refresh()->name)->toBe('Foreign Beef')
        ->and((float) $foreignIngredient->unit_cost)->not->toBe(1000.0)
        ->and($branch->id)->not->toBe($otherBranch->id);
});

test('owner assistant can create supported operational data with tenant permissions', function () {
    $owner = User::factory()->create();
    $branch = $owner->branches()->firstOrFail();
    $operator = new QrasaCrudOperator($owner);

    $branchResult = $operator->handle([
        'action' => 'create',
        'resource' => 'branch',
        'name' => 'AI Branch Bandung',
        'phone' => '08123456789',
    ]);

    expect($branchResult['ok'])->toBeTrue();
    $this->assertDatabaseHas('branches', [
        'user_id' => $owner->id,
        'name' => 'AI Branch Bandung',
    ]);

    $tableResult = $operator->handle([
        'action' => 'create',
        'resource' => 'dining_table',
        'branch_id' => $branch->id,
        'code' => 'AI-A1',
        'seats' => 4,
    ]);

    expect($tableResult['ok'])->toBeTrue();
    $this->assertDatabaseHas('dining_tables', [
        'branch_id' => $branch->id,
        'code' => 'AI-A1',
    ]);

    $itemResult = $operator->handle([
        'action' => 'create',
        'resource' => 'menu_item',
        'branch_id' => $branch->id,
        'category_name' => 'AI Drinks',
        'name' => 'AI Lemon Tea',
        'price' => 15000,
    ]);

    expect($itemResult['ok'])->toBeTrue();
    $this->assertDatabaseHas('menu_categories', [
        'branch_id' => $branch->id,
        'name' => 'AI Drinks',
    ]);
    $this->assertDatabaseHas('menu_items', [
        'branch_id' => $branch->id,
        'name' => 'AI Lemon Tea',
    ]);

    $promoResult = $operator->handle([
        'action' => 'create',
        'resource' => 'promo',
        'branch_id' => $branch->id,
        'name' => 'AI Diskon 10',
        'code' => 'AI10',
        'type' => 'percent',
        'discount_value' => 10,
        'valid_until' => now()->addWeek()->toDateString(),
    ]);

    expect($promoResult['ok'])->toBeTrue();
    $this->assertDatabaseHas('promo_vouchers', [
        'user_id' => $owner->id,
        'branch_id' => $branch->id,
        'code' => 'AI10',
    ]);
});

test('owner assistant creates dining table ranges through the fast path without timing out', function () {
    $owner = User::factory()->create();
    $branch = $owner->branches()->firstOrFail();

    $response = $this
        ->actingAs($owner)
        ->postJson(route('assistant.ask'), [
            'prompt' => 'tambah meja A1 sampe A10 untuk 4 orang, lalu A11 sampai A20 untuk meja 2 orang',
            'branch_id' => $branch->id,
            'request_id' => (string) Str::uuid(),
        ]);

    $response
        ->assertOk()
        ->assertJsonPath('tool_result.ok', true)
        ->assertJsonPath('tool_result.resource', 'dining_table')
        ->assertJsonPath('tool_result.details.created_count', 20);

    expect($response->json('message'))
        ->toContain('Created 20 dining tables')
        ->not->toContain('meja')
        ->not->toContain('berhasil');

    foreach (range(1, 10) as $number) {
        $this->assertDatabaseHas('dining_tables', [
            'branch_id' => $branch->id,
            'code' => 'A'.$number,
            'seats' => 4,
            'status' => 'available',
        ]);
    }

    foreach (range(11, 20) as $number) {
        $this->assertDatabaseHas('dining_tables', [
            'branch_id' => $branch->id,
            'code' => 'A'.$number,
            'seats' => 2,
            'status' => 'available',
        ]);
    }
});

test('owner assistant asks for a branch before creating tables when chat scope is all branches', function () {
    $owner = User::factory()->create();
    $owner->branches()->delete();
    Branch::factory()->create(['user_id' => $owner->id, 'name' => 'QRasa North']);
    Branch::factory()->create(['user_id' => $owner->id, 'name' => 'QRasa South']);

    $response = $this
        ->actingAs($owner)
        ->postJson(route('assistant.ask'), [
            'prompt' => 'tambah meja A1 sampe A10 untuk 4 orang',
            'include_all_branches' => true,
            'request_id' => (string) Str::uuid(),
        ]);

    $response
        ->assertOk()
        ->assertJsonPath('tool_result.ok', false)
        ->assertJsonPath('tool_result.needs_clarification', true)
        ->assertJsonPath('tool_result.missing_fields.0', 'branch_id');

    expect(DiningTable::query()->count())->toBe(0);
});

test('owner assistant refuses destructive deletes and does not remove data', function () {
    $owner = User::factory()->create();
    $branch = $owner->branches()->firstOrFail();
    $item = MenuItem::factory()->create(['branch_id' => $branch->id]);

    $result = (new QrasaCrudOperator($owner))->handle([
        'action' => 'delete',
        'resource' => 'menu_item',
        'id' => $item->id,
    ]);

    expect($result['ok'])->toBeFalse()
        ->and($result['confirmation_required'])->toBeTrue();

    $this->assertDatabaseHas('menu_items', [
        'id' => $item->id,
    ]);
});

test('owner assistant cannot update another owner tenant data', function () {
    $owner = User::factory()->create();
    $otherOwner = User::factory()->create();
    $otherBranch = $otherOwner->branches()->firstOrFail();
    $foreignTable = DiningTable::factory()->create([
        'branch_id' => $otherBranch->id,
        'code' => 'B9',
        'status' => 'available',
    ]);
    $foreignPromo = PromoVoucher::factory()->create([
        'user_id' => $otherOwner->id,
        'branch_id' => $otherBranch->id,
        'code' => 'OTHER10',
    ]);

    $operator = new QrasaCrudOperator($owner);

    $branchResult = $operator->handle([
        'action' => 'update',
        'resource' => 'branch',
        'id' => $otherBranch->id,
        'name' => 'Hijacked Branch',
    ]);
    $tableResult = $operator->handle([
        'action' => 'update',
        'resource' => 'dining_table',
        'id' => $foreignTable->id,
        'status' => 'maintenance',
    ]);
    $promoResult = $operator->handle([
        'action' => 'update',
        'resource' => 'promo',
        'id' => $foreignPromo->id,
        'name' => 'Hijacked Promo',
        'valid_until' => now()->addMonth()->toDateString(),
    ]);

    expect($branchResult['ok'])->toBeFalse()
        ->and($branchResult['forbidden'])->toBeTrue()
        ->and($tableResult['ok'])->toBeFalse()
        ->and($tableResult['forbidden'])->toBeTrue()
        ->and($promoResult['ok'])->toBeFalse()
        ->and($promoResult['forbidden'])->toBeTrue();

    expect($otherBranch->refresh()->name)->not->toBe('Hijacked Branch')
        ->and($foreignTable->refresh()->status)->toBe('available')
        ->and($foreignPromo->refresh()->name)->not->toBe('Hijacked Promo');
});

test('owner report tool summarizes only accessible owner branches and returns chart block', function () {
    $owner = User::factory()->create();
    $otherOwner = User::factory()->create();
    $branch = $owner->branches()->firstOrFail();
    $foreignBranch = $otherOwner->branches()->firstOrFail();

    $paidOrder = createPaidOrder($branch->id, 100000, 'Owner Item');
    createPaidOrder($foreignBranch->id, 999999, 'Foreign Item');

    $payload = json_decode((string) (new QrasaReportTool($owner))->handle(new ToolRequest([
        'period' => '7d',
        'include_all_branches' => true,
        'chart' => 'branch_revenue',
    ])), true);

    expect($payload['ok'])->toBeTrue()
        ->and($payload['summary']['paid_revenue'])->toEqual(100000.0)
        ->and($payload['chart']['type'])->toBe('bar')
        ->and($payload['chart_block'])->toContain('```qrasa-chart');

    expect(collect($payload['scope']['branches'])->pluck('id')->all())
        ->toContain($branch->id)
        ->not->toContain($foreignBranch->id);
    expect(collect($payload['top_items'])->pluck('item_name')->all())
        ->toContain('Owner Item')
        ->not->toContain('Foreign Item');

    expect(Order::query()->whereKey($paidOrder->id)->exists())->toBeTrue();
});

function createPaidOrder(int $branchId, float $amount, string $itemName): Order
{
    $order = Order::query()->create([
        'branch_id' => $branchId,
        'dining_table_id' => DiningTable::factory()->create(['branch_id' => $branchId])->id,
        'order_number' => 'ORD-AI-'.str_pad((string) (Order::query()->count() + 1), 4, '0', STR_PAD_LEFT),
        'channel' => 'qr',
        'order_source' => 'qr_menu',
        'customer_name' => 'AI Tester',
        'status' => OrderStatus::Completed->value,
        'subtotal' => $amount,
        'tax_amount' => 0,
        'service_amount' => 0,
        'discount_amount' => 0,
        'total_amount' => $amount,
        'placed_at' => now(),
        'paid_at' => now(),
    ]);

    $order->items()->create([
        'menu_item_id' => null,
        'item_name' => $itemName,
        'quantity' => 2,
        'unit_price' => $amount / 2,
        'line_subtotal' => $amount,
        'notes' => null,
    ]);

    Payment::query()->create([
        'order_id' => $order->id,
        'method' => 'cash',
        'status' => 'paid',
        'amount' => $amount,
        'paid_at' => now(),
    ]);

    return $order->refresh();
}

/**
 * @param  array<string, mixed>  $schema
 */
function assertOpenAiStrictSchema(array $schema): void
{
    $type = $schema['type'] ?? null;
    $isObject = $type === 'object' || (is_array($type) && in_array('object', $type, true));
    $allowsNull = is_array($type) && in_array('null', $type, true);

    if ($allowsNull && array_key_exists('enum', $schema)) {
        expect($schema['enum'])->toContain(null);
    }

    if ($isObject) {
        $properties = array_keys((array) ($schema['properties'] ?? []));
        $required = (array) ($schema['required'] ?? []);

        sort($properties);
        sort($required);

        expect($schema['additionalProperties'] ?? null)->toBeFalse()
            ->and($required)->toEqual($properties);

        foreach (($schema['properties'] ?? []) as $property) {
            if (is_array($property)) {
                assertOpenAiStrictSchema($property);
            }
        }
    }

    if (isset($schema['items']) && is_array($schema['items'])) {
        assertOpenAiStrictSchema($schema['items']);
    }
}
