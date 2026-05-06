<?php

namespace App\Ai\Tools;

use App\Enums\StockTransactionType;
use App\Models\User;
use App\Services\OwnerAssistant\QrasaSupplyChainOperator;
use Illuminate\Contracts\JsonSchema\JsonSchema;
use Illuminate\JsonSchema\Types\Type as SchemaType;
use Laravel\Ai\Contracts\Tool;
use Laravel\Ai\Tools\Request;
use Stringable;

class QrasaSupplyChainTool implements Tool
{
    public function __construct(
        private readonly User $user,
    ) {}

    public function description(): Stringable|string
    {
        return 'Create/update QRasa supply chain data with tenant-safe permission checks: suppliers, ingredients, recipes, stock adjustments, and supply chain reports with optional chart blocks. Delete requests are blocked and returned as confirmation_required.';
    }

    public function handle(Request $request): Stringable|string
    {
        $result = (new QrasaSupplyChainOperator($this->user))->handle($request->all());

        return json_encode($result, JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE) ?: '{}';
    }

    public function schema(JsonSchema $schema): array
    {
        $optional = static fn (SchemaType $type): SchemaType => $type->nullable()->required();
        $nullableEnum = static fn (array $values): array => [...array_values($values), null];

        return [
            'action' => $schema->string()
                ->enum(['create', 'update', 'delete', 'report'])
                ->required()
                ->description('Supply chain action. Use report for summaries/charts. Delete is never executed by this tool; it returns confirmation_required.'),
            'resource' => $schema->string()
                ->enum(['supplier', 'ingredient', 'recipe', 'stock_adjustment', 'report'])
                ->required()
                ->description('Supply chain resource to operate on. Use stock_adjustment for stock mutation ledger entries.'),
            'id' => $optional($schema->integer())
                ->description('Existing supplier, ingredient, menu item, or recipe id when known.'),
            'lookup_name' => $optional($schema->string())
                ->description('Existing name/code to find a resource when id is unknown.'),
            'branch_id' => $optional($schema->integer())
                ->description('Branch id for supply chain resources. Required when multiple supply-chain branches are possible unless branch_name is provided.'),
            'branch_name' => $optional($schema->string())
                ->description('Branch name/slug when branch_id is unknown.'),
            'name' => $optional($schema->string())
                ->description('New or created display name, such as supplier or ingredient name.'),
            'supplier_id' => $optional($schema->integer())
                ->description('Supplier id for ingredient create/update.'),
            'supplier_name' => $optional($schema->string())
                ->description('Supplier name when supplier_id is unknown.'),
            'contact_person' => $optional($schema->string())
                ->description('Supplier contact person.'),
            'phone' => $optional($schema->string())
                ->description('Supplier phone number.'),
            'email' => $optional($schema->string())
                ->description('Supplier email.'),
            'address' => $optional($schema->string())
                ->description('Supplier address.'),
            'payment_terms' => $optional($schema->string()->enum($nullableEnum(['cod', 'net_7', 'net_14', 'net_30'])))
                ->description('Supplier payment terms.'),
            'notes' => $optional($schema->string())
                ->description('Supplier notes, ingredient stock adjustment notes, or recipe notes.'),
            'is_active' => $optional($schema->boolean())
                ->description('Whether supplier or ingredient is active.'),
            'sku' => $optional($schema->string())
                ->description('Ingredient SKU. Must be unique per branch when provided.'),
            'unit' => $optional($schema->string())
                ->description('Ingredient stock unit or recipe line unit, for example kg, gram, liter, ml, pcs.'),
            'unit_cost' => $optional($schema->number())
                ->description('Ingredient unit cost in the selected branch currency.'),
            'stock_quantity' => $optional($schema->number())
                ->description('Ingredient current/target stock quantity. For stock_adjustment, this means target stock quantity.'),
            'initial_stock_quantity' => $optional($schema->number())
                ->description('Initial stock quantity when creating an ingredient.'),
            'min_stock_level' => $optional($schema->number())
                ->description('Ingredient low-stock threshold.'),
            'reorder_quantity' => $optional($schema->number())
                ->description('Recommended restock quantity for an ingredient.'),
            'expiry_tracking' => $optional($schema->boolean())
                ->description('Whether ingredient expiry is tracked.'),
            'ingredient_id' => $optional($schema->integer())
                ->description('Ingredient id for stock adjustment, or recipe line lookup.'),
            'ingredient_name' => $optional($schema->string())
                ->description('Ingredient name when ingredient_id is unknown.'),
            'quantity_change' => $optional($schema->number())
                ->description('Positive or negative stock movement quantity. Required for stock_adjustment unless stock_quantity target is supplied.'),
            'movement_type' => $optional($schema->string()->enum($nullableEnum(array_map(fn (StockTransactionType $type): string => $type->value, StockTransactionType::cases()))))
                ->description('Stock movement type. Never use order_deduction manually; it is automatic from completed orders.'),
            'menu_item_id' => $optional($schema->integer())
                ->description('Menu item id whose recipe should be created or updated.'),
            'menu_item_name' => $optional($schema->string())
                ->description('Menu item name when menu_item_id is unknown.'),
            'yield_quantity' => $optional($schema->number())
                ->description('Recipe yield quantity, usually number of portions produced by the recipe. Defaults to 1.'),
            'recipe_ingredients' => $optional($schema->array()
                ->items($schema->object([
                    'ingredient_id' => $optional($schema->integer()),
                    'ingredient_name' => $optional($schema->string()),
                    'quantity' => $optional($schema->number()),
                    'unit' => $optional($schema->string()),
                    'conversion_factor' => $optional($schema->number()),
                    'waste_factor' => $optional($schema->number()),
                ])))
                ->description('Recipe ingredient rows. Each row needs ingredient_id or ingredient_name and a quantity. Unit defaults to ingredient unit; conversion_factor defaults to 1; waste_factor defaults to 0.'),
            'period' => $optional($schema->string()->enum($nullableEnum(['today', '7d', '30d'])))
                ->description('Supply chain report period. Defaults to 7d.'),
            'include_all_branches' => $optional($schema->boolean())
                ->description('True when the owner asks for all accessible supply chain branches.'),
            'chart' => $optional($schema->string()->enum($nullableEnum(['none', 'auto', 'stock_value', 'low_stock', 'movement_trend', 'supplier_stock_value', 'usage_cost'])))
                ->description('Supply chain report chart type. Use auto for chart requests when the best chart is unclear.'),
        ];
    }
}
