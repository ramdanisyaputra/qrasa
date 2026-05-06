<?php

namespace App\Services\OwnerAssistant;

use App\Enums\StockTransactionType;
use App\Models\Branch;
use App\Models\Ingredient;
use App\Models\MenuItem;
use App\Models\Recipe;
use App\Models\StockTransaction;
use App\Models\Supplier;
use App\Models\User;
use App\Support\BranchUrlScope;
use Carbon\CarbonImmutable;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

class QrasaSupplyChainOperator
{
    /**
     * @var array<int, string>
     */
    private const PAYMENT_TERMS = ['cod', 'net_7', 'net_14', 'net_30'];

    /**
     * @var array<int, string>
     */
    private const REPORT_CHARTS = ['none', 'auto', 'stock_value', 'low_stock', 'movement_trend', 'supplier_stock_value', 'usage_cost'];

    public function __construct(
        private readonly User $user,
    ) {}

    /**
     * Execute a guarded supply chain request for the owner assistant.
     *
     * @param  array<string, mixed>  $input
     * @return array<string, mixed>
     */
    public function handle(array $input): array
    {
        $action = $this->normalizedAction($input['action'] ?? null);
        $resource = $this->normalizedResource($input['resource'] ?? null);

        if ($action === null) {
            return $this->needsClarification('The supply chain action is not clear yet. Choose create, update, delete, or report.', ['action']);
        }

        if ($resource === null) {
            return $this->needsClarification('The supply chain resource is not clear yet. Choose supplier, ingredient, recipe, stock_adjustment, or report.', ['resource']);
        }

        if ($action === 'delete') {
            return $this->deleteBlocked($resource);
        }

        if ($action === 'report' || $resource === 'report') {
            return $this->buildReport($input);
        }

        return DB::transaction(function () use ($action, $resource, $input): array {
            return match ($resource) {
                'supplier' => $this->handleSupplier($action, $input),
                'ingredient' => $this->handleIngredient($action, $input),
                'recipe' => $this->handleRecipe($action, $input),
                'stock_adjustment' => $this->handleStockAdjustment($input),
                default => $this->needsClarification('This supply chain resource is not supported yet.', ['resource']),
            };
        });
    }

    /**
     * @param  array<string, mixed>  $input
     * @return array<string, mixed>
     */
    private function handleSupplier(string $action, array $input): array
    {
        if ($action === 'create') {
            $branch = $this->resolveBranchForSupplyChain($input);

            if (! $branch instanceof Branch) {
                return $branch;
            }

            $name = $this->nullableString($input['name'] ?? null);

            if ($name === null) {
                return $this->needsClarification('Supplier name is required first.', ['name']);
            }

            if ($this->supplierNameExists((int) $branch->id, $name)) {
                return $this->error("Supplier {$name} already exists in branch {$branch->name}.");
            }

            $supplier = Supplier::query()->create([
                'user_id' => (int) $branch->user_id,
                'branch_id' => (int) $branch->id,
                'name' => $name,
                'contact_person' => $this->nullableString($input['contact_person'] ?? null),
                'phone' => $this->nullableString($input['phone'] ?? null),
                'email' => $this->nullableString($input['email'] ?? null),
                'address' => $this->nullableString($input['address'] ?? null),
                'payment_terms' => $this->paymentTerms($input['payment_terms'] ?? null),
                'is_active' => $this->booleanValue($input, 'is_active', true),
                'notes' => $this->nullableString($input['notes'] ?? null),
            ]);

            return $this->success(
                action: 'create',
                resource: 'supplier',
                id: (int) $supplier->id,
                name: $supplier->name,
                message: "Supplier {$supplier->name} was created in branch {$branch->name}.",
                url: route('supply-chain.suppliers.index', BranchUrlScope::query($branch), false),
                details: [
                    'branch_id' => (int) $branch->id,
                    'is_active' => (bool) $supplier->is_active,
                ],
            );
        }

        $supplier = $this->resolveSupplier($input);

        if (! $supplier instanceof Supplier) {
            return $supplier;
        }

        if (! $this->user->hasBranchPermission((int) $supplier->branch_id, 'manage-supply-chain')) {
            return $this->forbidden('You do not have manage-supply-chain access for this supplier.');
        }

        $branch = $this->resolveTargetBranchForUpdate($input, (int) $supplier->branch_id);

        if (! $branch instanceof Branch) {
            return $branch;
        }

        $updates = [
            'branch_id' => (int) $branch->id,
            'user_id' => (int) $branch->user_id,
        ];

        if ($this->hasValue($input, 'name')) {
            $newName = (string) $input['name'];

            if ($newName !== $supplier->name) {
                if ($this->supplierNameExists((int) $branch->id, $newName, (int) $supplier->id)) {
                    return $this->error("Supplier {$newName} already exists in branch {$branch->name}.");
                }

                $updates['name'] = $newName;
            }
        }

        foreach (['contact_person', 'phone', 'email', 'address', 'notes'] as $field) {
            if ($this->hasValue($input, $field)) {
                $updates[$field] = $this->nullableString($input[$field]);
            }
        }

        if ($this->hasValue($input, 'payment_terms')) {
            $paymentTerms = $this->paymentTerms($input['payment_terms']);

            if ($paymentTerms === null) {
                return $this->needsClarification('Supplier payment terms must be cod, net_7, net_14, or net_30.', ['payment_terms']);
            }

            $updates['payment_terms'] = $paymentTerms;
        }

        if (array_key_exists('is_active', $input) && $input['is_active'] !== null) {
            $updates['is_active'] = $this->booleanValue($input, 'is_active', true);
        }

        $meaningfulUpdates = array_diff_key($updates, array_flip(['branch_id', 'user_id']));

        if ($meaningfulUpdates === [] && (int) $supplier->branch_id === (int) $branch->id) {
            return $this->needsClarification('Which part of this supplier should be updated?', ['name', 'contact_person', 'phone', 'email', 'address', 'payment_terms', 'is_active', 'notes']);
        }

        $supplier->update($updates);
        $supplier->refresh();

        return $this->success(
            action: 'update',
            resource: 'supplier',
            id: (int) $supplier->id,
            name: $supplier->name,
            message: "Supplier {$supplier->name} was updated.",
            url: route('supply-chain.suppliers.index', BranchUrlScope::query((int) $supplier->branch_id), false),
            details: [
                'branch_id' => (int) $supplier->branch_id,
                'is_active' => (bool) $supplier->is_active,
            ],
        );
    }

    /**
     * @param  array<string, mixed>  $input
     * @return array<string, mixed>
     */
    private function handleIngredient(string $action, array $input): array
    {
        if ($action === 'create') {
            $branch = $this->resolveBranchForSupplyChain($input);

            if (! $branch instanceof Branch) {
                return $branch;
            }

            $name = $this->nullableString($input['name'] ?? null);
            $unit = $this->nullableString($input['unit'] ?? null);

            if ($name === null) {
                return $this->needsClarification('Ingredient name is required first.', ['name']);
            }

            if ($unit === null) {
                return $this->needsClarification('Ingredient unit is required first, for example kg, gram, liter, or pcs.', ['unit']);
            }

            if ($this->ingredientNameExists((int) $branch->id, $name)) {
                return $this->error("Ingredient {$name} already exists in branch {$branch->name}.");
            }

            $sku = $this->nullableString($input['sku'] ?? null);

            if ($sku !== null && $this->ingredientSkuExists((int) $branch->id, $sku)) {
                return $this->error("SKU {$sku} is already used in branch {$branch->name}.");
            }

            $supplier = $this->resolveOptionalSupplierForBranch($branch, $input);

            if (is_array($supplier)) {
                return $supplier;
            }

            $initialStockQuantity = $this->decimalValue($input['initial_stock_quantity'] ?? $input['stock_quantity'] ?? null) ?? 0.0;

            if ($initialStockQuantity < 0) {
                return $this->error('Initial stock cannot be negative.');
            }

            $ingredient = Ingredient::query()->create([
                'user_id' => (int) $branch->user_id,
                'branch_id' => (int) $branch->id,
                'supplier_id' => $supplier?->id,
                'name' => $name,
                'sku' => $sku,
                'unit' => $unit,
                'unit_cost' => $this->decimalValue($input['unit_cost'] ?? null) ?? 0.0,
                'stock_quantity' => 0,
                'min_stock_level' => $this->decimalValue($input['min_stock_level'] ?? null) ?? 0.0,
                'reorder_quantity' => $this->decimalValue($input['reorder_quantity'] ?? null) ?? 0.0,
                'expiry_tracking' => $this->booleanValue($input, 'expiry_tracking', false),
                'is_active' => $this->booleanValue($input, 'is_active', true),
            ]);

            if ($initialStockQuantity > 0) {
                $this->recordStockMovement(
                    ingredient: $ingredient,
                    type: StockTransactionType::ManualAdjust,
                    quantityChange: $initialStockQuantity,
                    notes: 'Initial ingredient stock from AI assistant.',
                );
            }

            $ingredient->refresh();

            return $this->success(
                action: 'create',
                resource: 'ingredient',
                id: (int) $ingredient->id,
                name: $ingredient->name,
                message: "Ingredient {$ingredient->name} was created in branch {$branch->name}.",
                url: route('supply-chain.ingredients.index', BranchUrlScope::query($branch), false),
                details: [
                    'branch_id' => (int) $branch->id,
                    'supplier_id' => $ingredient->supplier_id !== null ? (int) $ingredient->supplier_id : null,
                    'unit' => $ingredient->unit,
                    'stock_quantity' => round((float) $ingredient->stock_quantity, 3),
                    'is_active' => (bool) $ingredient->is_active,
                ],
            );
        }

        $ingredient = $this->resolveIngredient($input);

        if (! $ingredient instanceof Ingredient) {
            return $ingredient;
        }

        if (! $this->user->hasBranchPermission((int) $ingredient->branch_id, 'manage-supply-chain')) {
            return $this->forbidden('You do not have manage-supply-chain access for this ingredient.');
        }

        $branch = $this->resolveTargetBranchForUpdate($input, (int) $ingredient->branch_id);

        if (! $branch instanceof Branch) {
            return $branch;
        }

        $updates = [
            'branch_id' => (int) $branch->id,
            'user_id' => (int) $branch->user_id,
        ];

        if ($this->hasValue($input, 'name')) {
            $newName = (string) $input['name'];

            if ($newName !== $ingredient->name) {
                if ($this->ingredientNameExists((int) $branch->id, $newName, (int) $ingredient->id)) {
                    return $this->error("Ingredient {$newName} already exists in branch {$branch->name}.");
                }

                $updates['name'] = $newName;
            }
        }

        if ($this->hasValue($input, 'sku')) {
            $sku = (string) $input['sku'];

            if ($sku !== $ingredient->sku) {
                if ($this->ingredientSkuExists((int) $branch->id, $sku, (int) $ingredient->id)) {
                    return $this->error("SKU {$sku} is already used in branch {$branch->name}.");
                }

                $updates['sku'] = $sku;
            }
        }

        if ($this->hasValue($input, 'unit')) {
            $updates['unit'] = (string) $input['unit'];
        }

        foreach (['unit_cost', 'min_stock_level', 'reorder_quantity'] as $field) {
            if ($this->hasValue($input, $field)) {
                $value = $this->decimalValue($input[$field]);

                if ($value === null || $value < 0) {
                    return $this->error("The {$field} value cannot be negative.");
                }

                $updates[$field] = $value;
            }
        }

        if ($this->hasValue($input, 'supplier_id') || $this->hasValue($input, 'supplier_name')) {
            $supplier = $this->resolveOptionalSupplierForBranch($branch, $input);

            if (is_array($supplier)) {
                return $supplier;
            }

            $updates['supplier_id'] = $supplier?->id;
        }

        foreach (['expiry_tracking', 'is_active'] as $field) {
            if (array_key_exists($field, $input) && $input[$field] !== null) {
                $updates[$field] = $this->booleanValue($input, $field, (bool) $ingredient->{$field});
            }
        }

        $stockAdjustment = null;

        if ($this->hasValue($input, 'stock_quantity')) {
            $targetStock = $this->decimalValue($input['stock_quantity']);

            if ($targetStock === null) {
                return $this->needsClarification('Ingredient target stock is not valid yet.', ['stock_quantity']);
            }

            $stockAdjustment = round($targetStock - round((float) $ingredient->stock_quantity, 3), 3);
        } elseif ($this->hasValue($input, 'quantity_change')) {
            $stockAdjustment = $this->decimalValue($input['quantity_change']);
        }

        $meaningfulUpdates = array_diff_key($updates, array_flip(['branch_id', 'user_id']));

        if ($meaningfulUpdates === [] && (int) $ingredient->branch_id === (int) $branch->id && $stockAdjustment === null) {
            return $this->needsClarification('Which part of this ingredient should be updated?', ['name', 'supplier_id', 'unit', 'unit_cost', 'min_stock_level', 'reorder_quantity', 'stock_quantity', 'is_active']);
        }

        if ($meaningfulUpdates !== [] || (int) $ingredient->branch_id !== (int) $branch->id) {
            $ingredient->update($updates);
            $ingredient->refresh();
        }

        if ($stockAdjustment !== null && round((float) $stockAdjustment, 3) !== 0.0) {
            $this->recordStockMovement(
                ingredient: $ingredient,
                type: StockTransactionType::ManualAdjust,
                quantityChange: (float) $stockAdjustment,
                notes: $this->nullableString($input['notes'] ?? null) ?? 'Ingredient stock adjustment from AI assistant.',
            );

            $ingredient->refresh();
        }

        return $this->success(
            action: 'update',
            resource: 'ingredient',
            id: (int) $ingredient->id,
            name: $ingredient->name,
            message: "Ingredient {$ingredient->name} was updated.",
            url: route('supply-chain.ingredients.index', BranchUrlScope::query((int) $ingredient->branch_id), false),
            details: [
                'branch_id' => (int) $ingredient->branch_id,
                'supplier_id' => $ingredient->supplier_id !== null ? (int) $ingredient->supplier_id : null,
                'unit' => $ingredient->unit,
                'stock_quantity' => round((float) $ingredient->stock_quantity, 3),
                'is_active' => (bool) $ingredient->is_active,
            ],
        );
    }

    /**
     * @param  array<string, mixed>  $input
     * @return array<string, mixed>
     */
    private function handleRecipe(string $action, array $input): array
    {
        if (! in_array($action, ['create', 'update'], true)) {
            return $this->needsClarification('Recipes can only be created or updated from AI.', ['action']);
        }

        $menuItem = $this->resolveSupplyChainMenuItem($input);

        if (! $menuItem instanceof MenuItem) {
            return $menuItem;
        }

        if (! $this->user->hasBranchPermission((int) $menuItem->branch_id, 'manage-supply-chain')) {
            return $this->forbidden('You do not have manage-supply-chain access for this menu recipe.');
        }

        $existingRecipe = $menuItem->recipe()->first();
        $yieldQuantity = $this->decimalValue($input['yield_quantity'] ?? null)
            ?? ($existingRecipe !== null ? (float) $existingRecipe->yield_quantity : 1.0);

        if ($yieldQuantity <= 0) {
            return $this->needsClarification('Recipe yield must be greater than 0.', ['yield_quantity']);
        }

        $lines = $this->recipeLines($input, (int) $menuItem->branch_id);

        if (! is_array($lines) || ($lines['ok'] ?? true) === false) {
            return $lines;
        }

        DB::transaction(function () use ($menuItem, $yieldQuantity, $input, $lines): void {
            $recipe = Recipe::query()->updateOrCreate(
                ['menu_item_id' => (int) $menuItem->id],
                [
                    'branch_id' => (int) $menuItem->branch_id,
                    'yield_quantity' => $yieldQuantity,
                    'notes' => $this->nullableString($input['notes'] ?? null),
                ],
            );

            $recipe->ingredients()->delete();
            $recipe->ingredients()->createMany($lines);
        });

        $recipe = $menuItem->fresh()->recipe;

        return $this->success(
            action: $existingRecipe === null ? 'create' : 'update',
            resource: 'recipe',
            id: (int) ($recipe?->id ?? 0),
            name: $menuItem->name,
            message: "Recipe for {$menuItem->name} was saved.",
            url: route('supply-chain.recipes.index', BranchUrlScope::query((int) $menuItem->branch_id, ['menu_item_id' => $menuItem->id]), false),
            details: [
                'branch_id' => (int) $menuItem->branch_id,
                'menu_item_id' => (int) $menuItem->id,
                'yield_quantity' => round((float) ($recipe?->yield_quantity ?? $yieldQuantity), 3),
                'ingredients_count' => count($lines),
            ],
        );
    }

    /**
     * @param  array<string, mixed>  $input
     * @return array<string, mixed>
     */
    private function handleStockAdjustment(array $input): array
    {
        $ingredient = $this->resolveIngredient($input);

        if (! $ingredient instanceof Ingredient) {
            return $ingredient;
        }

        if (! $this->user->hasBranchPermission((int) $ingredient->branch_id, 'manage-supply-chain')) {
            return $this->forbidden('You do not have manage-supply-chain access for this ingredient stock.');
        }

        $movementType = $this->stockTransactionType($input['movement_type'] ?? null) ?? StockTransactionType::ManualAdjust;

        if ($movementType === StockTransactionType::OrderDeduction) {
            return $this->error('Order deductions are created automatically from completed orders, not from AI chat.');
        }

        if ($this->hasValue($input, 'quantity_change')) {
            $quantityChange = $this->decimalValue($input['quantity_change']);
        } elseif ($this->hasValue($input, 'stock_quantity')) {
            $targetStock = $this->decimalValue($input['stock_quantity']);
            $quantityChange = $targetStock === null
                ? null
                : round($targetStock - round((float) $ingredient->stock_quantity, 3), 3);
        } else {
            return $this->needsClarification('How much should the stock change? Provide quantity_change or target stock_quantity.', ['quantity_change', 'stock_quantity']);
        }

        if ($quantityChange === null || round((float) $quantityChange, 3) === 0.0) {
            return $this->needsClarification('Stock change must be greater or less than 0.', ['quantity_change']);
        }

        $transaction = $this->recordStockMovement(
            ingredient: $ingredient,
            type: $movementType,
            quantityChange: (float) $quantityChange,
            notes: $this->nullableString($input['notes'] ?? null) ?? "{$movementType->label()} stock movement from AI assistant.",
        );

        $ingredient->refresh();

        return $this->success(
            action: 'create',
            resource: 'stock_adjustment',
            id: (int) $transaction->id,
            name: $ingredient->name,
            message: "Stock for {$ingredient->name} was adjusted.",
            url: route('supply-chain.stock-transactions.index', BranchUrlScope::query((int) $ingredient->branch_id, ['ingredient_id' => $ingredient->id]), false),
            details: [
                'branch_id' => (int) $ingredient->branch_id,
                'ingredient_id' => (int) $ingredient->id,
                'movement_type' => $movementType->value,
                'quantity_change' => round((float) $transaction->quantity_change, 3),
                'quantity_after' => round((float) $ingredient->stock_quantity, 3),
                'unit' => $ingredient->unit,
            ],
        );
    }

    /**
     * @param  array<string, mixed>  $input
     * @return array<string, mixed>
     */
    private function buildReport(array $input): array
    {
        $branches = $this->resolveReportBranches($input);

        if (! $branches instanceof Collection) {
            return $branches;
        }

        [$start, $end, $periodLabel] = $this->periodWindow($input['period'] ?? null);
        $branchIds = $branches->pluck('id')->map(fn ($id): int => (int) $id)->values()->all();
        $chartKey = in_array(($input['chart'] ?? null), self::REPORT_CHARTS, true)
            ? (string) $input['chart']
            : 'auto';

        $ingredients = Ingredient::query()
            ->whereIn('branch_id', $branchIds)
            ->with(['branch:id,name', 'supplier:id,name'])
            ->orderBy('name')
            ->get(['id', 'branch_id', 'supplier_id', 'name', 'unit', 'unit_cost', 'stock_quantity', 'min_stock_level', 'reorder_quantity', 'is_active']);

        $stockValueItems = $ingredients
            ->map(fn (Ingredient $ingredient): array => [
                'branch_name' => $ingredient->branch?->name,
                'ingredient_name' => $ingredient->name,
                'supplier_name' => $ingredient->supplier?->name,
                'unit' => $ingredient->unit,
                'stock_quantity' => round((float) $ingredient->stock_quantity, 3),
                'unit_cost' => round((float) $ingredient->unit_cost, 2),
                'stock_value' => round(round((float) $ingredient->stock_quantity, 3) * round((float) $ingredient->unit_cost, 2), 2),
            ])
            ->sortByDesc('stock_value')
            ->values();

        $lowStockItems = $ingredients
            ->filter(fn (Ingredient $ingredient): bool => (bool) $ingredient->is_active
                && round((float) $ingredient->stock_quantity, 3) <= round((float) $ingredient->min_stock_level, 3))
            ->map(fn (Ingredient $ingredient): array => [
                'branch_name' => $ingredient->branch?->name,
                'ingredient_name' => $ingredient->name,
                'supplier_name' => $ingredient->supplier?->name,
                'stock_quantity' => round((float) $ingredient->stock_quantity, 3),
                'min_stock_level' => round((float) $ingredient->min_stock_level, 3),
                'recommended_reorder_quantity' => round((float) $ingredient->reorder_quantity, 3),
                'unit' => $ingredient->unit,
                'estimated_restock_value' => round(round((float) $ingredient->reorder_quantity, 3) * round((float) $ingredient->unit_cost, 2), 2),
            ])
            ->sortByDesc('estimated_restock_value')
            ->values();

        $transactionsQuery = StockTransaction::query()
            ->whereIn('branch_id', $branchIds)
            ->whereBetween('created_at', [$start, $end]);

        $movementSummary = (clone $transactionsQuery)
            ->selectRaw('COUNT(*) as total_transactions')
            ->selectRaw('SUM(CASE WHEN quantity_change > 0 THEN quantity_change * COALESCE(unit_cost, 0) ELSE 0 END) as inbound_value')
            ->selectRaw('SUM(CASE WHEN quantity_change < 0 THEN ABS(quantity_change) * COALESCE(unit_cost, 0) ELSE 0 END) as outbound_value')
            ->first();

        $periodTransactions = (int) ($movementSummary?->total_transactions ?? 0);
        $periodInboundValue = round((float) ($movementSummary?->inbound_value ?? 0), 2);
        $periodOutboundValue = round((float) ($movementSummary?->outbound_value ?? 0), 2);

        $movementTypeBreakdown = (clone $transactionsQuery)
            ->selectRaw('type, COUNT(*) as transactions_count')
            ->selectRaw('SUM(ABS(quantity_change) * COALESCE(unit_cost, 0)) as total_value')
            ->groupBy('type')
            ->orderByDesc('transactions_count')
            ->get()
            ->map(function ($row): array {
                $type = $row->type instanceof StockTransactionType
                    ? $row->type
                    : StockTransactionType::tryFrom((string) $row->type);
                $typeValue = $type?->value ?? (string) $row->type;

                return [
                    'type' => $typeValue,
                    'label' => $type?->label() ?? str($typeValue)->headline()->toString(),
                    'transactions_count' => (int) $row->transactions_count,
                    'total_value' => round((float) ($row->total_value ?? 0), 2),
                ];
            })
            ->values()
            ->all();

        $topUsageIngredients = StockTransaction::query()
            ->join('ingredients', 'ingredients.id', '=', 'stock_transactions.ingredient_id')
            ->join('branches', 'branches.id', '=', 'stock_transactions.branch_id')
            ->whereIn('stock_transactions.branch_id', $branchIds)
            ->whereBetween('stock_transactions.created_at', [$start, $end])
            ->where('stock_transactions.type', StockTransactionType::OrderDeduction->value)
            ->groupBy('stock_transactions.ingredient_id', 'ingredients.name', 'ingredients.unit', 'branches.name')
            ->selectRaw('branches.name as branch_name')
            ->selectRaw('ingredients.name as ingredient_name')
            ->selectRaw('ingredients.unit as unit')
            ->selectRaw('SUM(ABS(stock_transactions.quantity_change)) as total_quantity')
            ->selectRaw('SUM(ABS(stock_transactions.quantity_change) * COALESCE(stock_transactions.unit_cost, 0)) as total_cost')
            ->orderByDesc('total_cost')
            ->limit(8)
            ->get()
            ->map(fn ($row): array => [
                'branch_name' => (string) $row->branch_name,
                'ingredient_name' => (string) $row->ingredient_name,
                'unit' => (string) $row->unit,
                'total_quantity' => round((float) $row->total_quantity, 3),
                'total_cost' => round((float) $row->total_cost, 2),
            ])
            ->values()
            ->all();

        $supplierOverview = Supplier::query()
            ->whereIn('branch_id', $branchIds)
            ->with(['branch:id,name', 'ingredients:id,supplier_id,stock_quantity,unit_cost,is_active'])
            ->withCount('ingredients')
            ->orderBy('name')
            ->get(['id', 'branch_id', 'name', 'is_active'])
            ->map(fn (Supplier $supplier): array => [
                'branch_name' => $supplier->branch?->name,
                'supplier_name' => $supplier->name,
                'is_active' => (bool) $supplier->is_active,
                'ingredients_count' => (int) $supplier->ingredients_count,
                'active_ingredients_count' => $supplier->ingredients->where('is_active', true)->count(),
                'stock_value' => round((float) $supplier->ingredients->sum(
                    fn (Ingredient $ingredient): float => round((float) $ingredient->stock_quantity, 3) * round((float) $ingredient->unit_cost, 2),
                ), 2),
            ])
            ->sortByDesc('stock_value')
            ->values();

        $trend = $this->movementTrend($branchIds, $start, $end);
        $configuredRecipes = Recipe::query()->whereIn('branch_id', $branchIds)->count();
        $totalMenuItems = MenuItem::query()->whereIn('branch_id', $branchIds)->count();
        $stockValue = round((float) $stockValueItems->sum('stock_value'), 2);
        $chart = $chartKey === 'none' ? null : $this->supplyChartPayload(
            chartKey: $chartKey,
            stockValueItems: $stockValueItems,
            lowStockItems: $lowStockItems,
            supplierOverview: $supplierOverview,
            topUsageIngredients: $topUsageIngredients,
            trend: $trend,
        );

        return [
            'ok' => true,
            'report_type' => 'supply_chain',
            'period' => [
                'label' => $periodLabel,
                'start_date' => $start->toDateString(),
                'end_date' => $end->toDateString(),
            ],
            'scope' => [
                'mode' => $branches->count() > 1 ? 'all_accessible_branches' : 'single_branch',
                'label' => $branches->count() > 1 ? 'All branches with supply chain access' : (string) $branches->first()?->name,
                'branches' => $branches
                    ->map(fn (Branch $branch): array => [
                        'id' => (int) $branch->id,
                        'name' => $branch->name,
                    ])
                    ->values()
                    ->all(),
            ],
            'summary' => [
                'stock_value' => $stockValue,
                'total_ingredients' => $ingredients->count(),
                'active_ingredients' => $ingredients->where('is_active', true)->count(),
                'low_stock_count' => $lowStockItems->count(),
                'active_suppliers' => $supplierOverview->where('is_active', true)->count(),
                'configured_recipes' => $configuredRecipes,
                'total_menu_items' => $totalMenuItems,
                'menu_recipe_coverage_percent' => $totalMenuItems > 0 ? round(($configuredRecipes / $totalMenuItems) * 100, 1) : 0.0,
                'period_transactions' => $periodTransactions,
                'period_inbound_value' => $periodInboundValue,
                'period_outbound_value' => $periodOutboundValue,
                'period_usage_cost' => round((float) collect($topUsageIngredients)->sum('total_cost'), 2),
                'estimated_restock_value' => round((float) $lowStockItems->sum('estimated_restock_value'), 2),
            ],
            'stock_value_by_ingredient' => $stockValueItems->take(8)->all(),
            'low_stock_items' => $lowStockItems->take(12)->all(),
            'supplier_overview' => $supplierOverview->take(10)->all(),
            'movement_type_breakdown' => $movementTypeBreakdown,
            'top_usage_ingredients' => $topUsageIngredients,
            'movement_trend' => $trend,
            'chart' => $chart,
            'chart_block' => $chart === null
                ? null
                : "```qrasa-chart\n".json_encode($chart, JSON_PRETTY_PRINT | JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE)."\n```",
            'assistant_instruction' => 'Explain concisely in the requested response language from the latest assistant prompt. If chart_block is not null and the owner asked for a chart or visual, include that chart_block exactly once at the end of the answer.',
        ];
    }

    private function normalizedAction(mixed $value): ?string
    {
        $action = Str::of((string) $value)->lower()->trim()->toString();

        return in_array($action, ['create', 'update', 'delete', 'report'], true) ? $action : null;
    }

    private function normalizedResource(mixed $value): ?string
    {
        $resource = Str::of((string) $value)->lower()->trim()->replace('-', '_')->replace(' ', '_')->toString();

        return match ($resource) {
            'supplier', 'suppliers', 'vendor', 'vendors', 'pemasok' => 'supplier',
            'ingredient', 'ingredients', 'bahan', 'bahan_baku', 'inventory_item', 'stok_bahan' => 'ingredient',
            'recipe', 'recipes', 'resep', 'bom' => 'recipe',
            'stock', 'stock_adjustment', 'stock_transaction', 'stock_transactions', 'mutasi_stok', 'adjustment', 'penyesuaian_stok' => 'stock_adjustment',
            'report', 'reports', 'laporan', 'supply_chain_report' => 'report',
            default => null,
        };
    }

    /**
     * @param  array<string, mixed>  $input
     */
    private function resolveBranchForSupplyChain(array $input): Branch|array
    {
        $branches = $this->manageableSupplyChainBranches();

        if ($branches->isEmpty()) {
            return $this->forbidden('No branch is available where you can manage supply chain.');
        }

        $branchId = $this->positiveInteger($input['branch_id'] ?? null);
        $branchName = $this->nullableString($input['branch_name'] ?? null);

        if ($branchId !== null) {
            $branch = $branches->firstWhere('id', $branchId);

            return $branch instanceof Branch
                ? $branch
                : $this->forbidden('The selected supply chain branch is not accessible or lacks the required permission.');
        }

        if ($branchName !== null) {
            $branch = $this->findBranchByName($branches, $branchName);

            return $branch instanceof Branch
                ? $branch
                : $this->needsClarification("Branch {$branchName} was not found in your supply chain access.", ['branch_id']);
        }

        if ($branches->count() === 1) {
            /** @var Branch $branch */
            $branch = $branches->first();

            return $branch;
        }

        return $this->needsClarification(
            'Which branch should be used for this supply chain action?',
            ['branch_id'],
            ['available_branches' => $this->branchOptions($branches)],
        );
    }

    /**
     * @return Collection<int, Branch>
     */
    private function manageableSupplyChainBranches(): Collection
    {
        return $this->user
            ->accessibleBranchesQuery()
            ->orderBy('name')
            ->get()
            ->filter(fn (Branch $branch): bool => $this->user->hasBranchPermission($branch, 'manage-supply-chain'))
            ->values();
    }

    private function resolveTargetBranchForUpdate(array $input, int $currentBranchId): Branch|array
    {
        if ($this->hasValue($input, 'branch_id') || $this->hasValue($input, 'branch_name')) {
            return $this->resolveBranchForSupplyChain($input);
        }

        $branch = $this->manageableSupplyChainBranches()->firstWhere('id', $currentBranchId);

        return $branch instanceof Branch
            ? $branch
            : $this->forbidden('This supply chain data branch is not accessible.');
    }

    /**
     * @param  array<string, mixed>  $input
     */
    private function resolveSupplier(array $input): Supplier|array
    {
        $branchIds = $this->manageableSupplyChainBranches()->pluck('id')->map(fn ($id): int => (int) $id)->all();

        if ($branchIds === []) {
            return $this->forbidden('No branch is available where you can manage suppliers.');
        }

        $supplierId = $this->positiveInteger($input['id'] ?? $input['supplier_id'] ?? null);

        if ($supplierId !== null) {
            $supplier = Supplier::query()
                ->whereIn('branch_id', $branchIds)
                ->whereKey($supplierId)
                ->first();

            return $supplier instanceof Supplier
                ? $supplier
                : $this->forbidden('This supplier was not found in a branch you can manage.');
        }

        $lookup = $this->nullableString($input['lookup_name'] ?? $input['supplier_name'] ?? null);

        if ($lookup === null && $this->hasValue($input, 'name') && $this->hasAnyUpdateField($input, ['contact_person', 'phone', 'email', 'address', 'payment_terms', 'is_active', 'notes'])) {
            $lookup = $this->nullableString($input['name']);
        }

        if ($lookup === null) {
            return $this->needsClarification('Which supplier should be updated? Use id or lookup_name with the existing supplier name.', ['id', 'lookup_name']);
        }

        $branch = $this->resolveBranchForSupplyChain($input);

        if (! $branch instanceof Branch) {
            return $branch;
        }

        $supplier = Supplier::query()
            ->where('branch_id', (int) $branch->id)
            ->whereRaw('LOWER(name) = ?', [Str::lower($lookup)])
            ->first();

        return $supplier instanceof Supplier
            ? $supplier
            : $this->needsClarification("Supplier {$lookup} was not found in branch {$branch->name}.", ['id']);
    }

    /**
     * @param  array<string, mixed>  $input
     */
    private function resolveIngredient(array $input): Ingredient|array
    {
        $branchIds = $this->manageableSupplyChainBranches()->pluck('id')->map(fn ($id): int => (int) $id)->all();

        if ($branchIds === []) {
            return $this->forbidden('No branch is available where you can manage ingredients.');
        }

        $ingredientId = $this->positiveInteger($input['id'] ?? $input['ingredient_id'] ?? null);

        if ($ingredientId !== null) {
            $ingredient = Ingredient::query()
                ->whereIn('branch_id', $branchIds)
                ->whereKey($ingredientId)
                ->first();

            return $ingredient instanceof Ingredient
                ? $ingredient
                : $this->forbidden('This ingredient was not found in a branch you can manage.');
        }

        $lookup = $this->nullableString($input['lookup_name'] ?? $input['ingredient_name'] ?? null);

        if ($lookup === null && $this->hasValue($input, 'name') && $this->hasAnyUpdateField($input, [
            'supplier_id',
            'supplier_name',
            'sku',
            'unit',
            'unit_cost',
            'min_stock_level',
            'reorder_quantity',
            'stock_quantity',
            'quantity_change',
            'expiry_tracking',
            'is_active',
        ])) {
            $lookup = $this->nullableString($input['name']);
        }

        if ($lookup === null) {
            return $this->needsClarification('Which ingredient should be used? Use id, ingredient_id, lookup_name, or ingredient_name.', ['id', 'ingredient_id', 'lookup_name']);
        }

        $branch = $this->resolveBranchForSupplyChain($input);

        if (! $branch instanceof Branch) {
            return $branch;
        }

        $ingredient = Ingredient::query()
            ->where('branch_id', (int) $branch->id)
            ->where(function (Builder $query) use ($lookup): void {
                $query->whereRaw('LOWER(name) = ?', [Str::lower($lookup)])
                    ->orWhereRaw('LOWER(sku) = ?', [Str::lower($lookup)]);
            })
            ->first();

        return $ingredient instanceof Ingredient
            ? $ingredient
            : $this->needsClarification("Ingredient {$lookup} was not found in branch {$branch->name}.", ['id']);
    }

    /**
     * @param  array<string, mixed>  $input
     */
    private function resolveSupplyChainMenuItem(array $input): MenuItem|array
    {
        $branchIds = $this->manageableSupplyChainBranches()->pluck('id')->map(fn ($id): int => (int) $id)->all();

        if ($branchIds === []) {
            return $this->forbidden('No branch is available where you can manage recipes.');
        }

        $menuItemId = $this->positiveInteger($input['menu_item_id'] ?? $input['id'] ?? null);

        if ($menuItemId !== null) {
            $item = MenuItem::query()
                ->whereIn('branch_id', $branchIds)
                ->whereKey($menuItemId)
                ->with('recipe')
                ->first();

            return $item instanceof MenuItem
                ? $item
                : $this->forbidden('This menu item was not found in a branch where you can manage supply chain.');
        }

        $lookup = $this->nullableString($input['menu_item_name'] ?? $input['lookup_name'] ?? $input['name'] ?? null);

        if ($lookup === null) {
            return $this->needsClarification('Which menu item is this recipe for? Provide menu_item_id or menu_item_name.', ['menu_item_id', 'menu_item_name']);
        }

        $branch = $this->resolveBranchForSupplyChain($input);

        if (! $branch instanceof Branch) {
            return $branch;
        }

        $item = MenuItem::query()
            ->where('branch_id', (int) $branch->id)
            ->where(function (Builder $query) use ($lookup): void {
                $query->whereRaw('LOWER(name) = ?', [Str::lower($lookup)])
                    ->orWhereRaw('LOWER(slug) = ?', [Str::lower(Str::slug($lookup))]);
            })
            ->with('recipe')
            ->first();

        return $item instanceof MenuItem
            ? $item
            : $this->needsClarification("Menu item {$lookup} was not found in branch {$branch->name}.", ['menu_item_id']);
    }

    /**
     * @param  array<string, mixed>  $input
     */
    private function resolveOptionalSupplierForBranch(Branch $branch, array $input): Supplier|array|null
    {
        $supplierId = $this->positiveInteger($input['supplier_id'] ?? null);
        $supplierName = $this->nullableString($input['supplier_name'] ?? null);

        if ($supplierId === null && $supplierName === null) {
            return null;
        }

        $query = Supplier::query()->where('branch_id', (int) $branch->id);
        $supplier = $supplierId !== null
            ? (clone $query)->whereKey($supplierId)->first()
            : (clone $query)->whereRaw('LOWER(name) = ?', [Str::lower((string) $supplierName)])->first();

        return $supplier instanceof Supplier
            ? $supplier
            : $this->needsClarification("Ingredient supplier was not found in branch {$branch->name}.", ['supplier_id']);
    }

    /**
     * @param  array<string, mixed>  $input
     * @return array<int, array<string, mixed>>|array<string, mixed>
     */
    private function recipeLines(array $input, int $branchId): array
    {
        $rawLines = $input['recipe_ingredients'] ?? null;

        if (! is_array($rawLines) || $rawLines === []) {
            return $this->needsClarification('Recipe needs at least one ingredient.', ['recipe_ingredients']);
        }

        $lines = [];
        $usedIngredientIds = [];

        foreach (array_values($rawLines) as $index => $rawLine) {
            if (! is_array($rawLine)) {
                return $this->needsClarification("Recipe row {$index} is not valid yet.", ['recipe_ingredients']);
            }

            $ingredient = $this->resolveRecipeIngredient($rawLine, $branchId);

            if (! $ingredient instanceof Ingredient) {
                return $ingredient;
            }

            if (in_array((int) $ingredient->id, $usedIngredientIds, true)) {
                return $this->error("Ingredient {$ingredient->name} appears more than once in the recipe.");
            }

            $quantity = $this->decimalValue($rawLine['quantity'] ?? null);

            if ($quantity === null || $quantity <= 0) {
                return $this->needsClarification("Quantity for {$ingredient->name} must be greater than 0.", ['recipe_ingredients']);
            }

            $conversionFactor = $this->decimalValue($rawLine['conversion_factor'] ?? null) ?? 1.0;
            $wasteFactor = $this->decimalValue($rawLine['waste_factor'] ?? null) ?? 0.0;

            if ($conversionFactor <= 0) {
                return $this->needsClarification("Conversion factor for {$ingredient->name} must be greater than 0.", ['recipe_ingredients']);
            }

            if ($wasteFactor < 0 || $wasteFactor > 1) {
                return $this->error("Waste factor for {$ingredient->name} must be between 0 and 1.");
            }

            $usedIngredientIds[] = (int) $ingredient->id;
            $lines[] = [
                'ingredient_id' => (int) $ingredient->id,
                'quantity' => $quantity,
                'unit' => $this->nullableString($rawLine['unit'] ?? null) ?? $ingredient->unit,
                'conversion_factor' => $conversionFactor,
                'waste_factor' => $wasteFactor,
            ];
        }

        return $lines;
    }

    /**
     * @param  array<string, mixed>  $rawLine
     */
    private function resolveRecipeIngredient(array $rawLine, int $branchId): Ingredient|array
    {
        $ingredientId = $this->positiveInteger($rawLine['ingredient_id'] ?? null);
        $ingredientName = $this->nullableString($rawLine['ingredient_name'] ?? null);

        if ($ingredientId !== null) {
            $ingredient = Ingredient::query()
                ->where('branch_id', $branchId)
                ->whereKey($ingredientId)
                ->first();

            return $ingredient instanceof Ingredient
                ? $ingredient
                : $this->needsClarification('One recipe ingredient does not belong to this menu branch.', ['recipe_ingredients']);
        }

        if ($ingredientName === null) {
            return $this->needsClarification('Each recipe row needs ingredient_id or ingredient_name.', ['recipe_ingredients']);
        }

        $ingredient = Ingredient::query()
            ->where('branch_id', $branchId)
            ->whereRaw('LOWER(name) = ?', [Str::lower($ingredientName)])
            ->first();

        return $ingredient instanceof Ingredient
            ? $ingredient
            : $this->needsClarification("Ingredient {$ingredientName} was not found for this recipe.", ['recipe_ingredients']);
    }

    private function recordStockMovement(
        Ingredient $ingredient,
        StockTransactionType $type,
        float $quantityChange,
        string $notes,
    ): StockTransaction {
        /** @var Ingredient $lockedIngredient */
        $lockedIngredient = Ingredient::query()
            ->lockForUpdate()
            ->findOrFail($ingredient->id);

        $quantityBefore = round((float) $lockedIngredient->stock_quantity, 3);
        $normalizedChange = round($quantityChange, 3);
        $quantityAfter = round($quantityBefore + $normalizedChange, 3);

        $lockedIngredient->update([
            'stock_quantity' => $quantityAfter,
        ]);

        return StockTransaction::query()->create([
            'user_id' => (int) $lockedIngredient->user_id,
            'branch_id' => (int) $lockedIngredient->branch_id,
            'ingredient_id' => (int) $lockedIngredient->id,
            'type' => $type->value,
            'reference_type' => null,
            'reference_id' => null,
            'quantity_before' => $quantityBefore,
            'quantity_change' => $normalizedChange,
            'quantity_after' => $quantityAfter,
            'unit_cost' => $lockedIngredient->unit_cost,
            'notes' => $notes,
            'created_by' => (int) $this->user->id,
            'created_at' => now(),
        ]);
    }

    /**
     * @param  array<string, mixed>  $input
     * @return Collection<int, Branch>|array<string, mixed>
     */
    private function resolveReportBranches(array $input): Collection|array
    {
        $branches = $this->manageableSupplyChainBranches();

        if ($branches->isEmpty()) {
            return $this->forbidden('No branch with manage-supply-chain access is available for supply chain reports.');
        }

        if ($this->booleanValue($input, 'include_all_branches', false)) {
            return $branches;
        }

        $branchId = $this->positiveInteger($input['branch_id'] ?? null);
        $branchName = $this->nullableString($input['branch_name'] ?? null);

        if ($branchId !== null) {
            $branch = $branches->firstWhere('id', $branchId);

            return $branch instanceof Branch
                ? collect([$branch])
                : $this->forbidden('The selected supply chain branch is not accessible.');
        }

        if ($branchName !== null) {
            $branch = $this->findBranchByName($branches, $branchName);

            return $branch instanceof Branch
                ? collect([$branch])
                : $this->needsClarification("Branch {$branchName} was not found in your supply chain access.", ['branch_id']);
        }

        if ($branches->count() === 1) {
            return $branches;
        }

        return $this->needsClarification(
            'Should the supply chain report use one branch or all branches?',
            ['branch_id', 'include_all_branches'],
            ['available_branches' => $this->branchOptions($branches)],
        );
    }

    /**
     * @return array{0: CarbonImmutable, 1: CarbonImmutable, 2: string}
     */
    private function periodWindow(mixed $period): array
    {
        $periodKey = in_array($period, ['today', '7d', '30d'], true) ? (string) $period : '7d';
        $today = CarbonImmutable::now()->startOfDay();

        $start = match ($periodKey) {
            'today' => $today,
            '30d' => $today->subDays(29),
            default => $today->subDays(6),
        };

        return [
            $start,
            CarbonImmutable::now()->endOfDay(),
            match ($periodKey) {
                'today' => 'Today',
                '30d' => 'Last 30 days',
                default => 'Last 7 days',
            },
        ];
    }

    /**
     * @param  array<int, int>  $branchIds
     * @return array<int, array<string, mixed>>
     */
    private function movementTrend(array $branchIds, CarbonImmutable $start, CarbonImmutable $end): array
    {
        $rows = StockTransaction::query()
            ->selectRaw('DATE(created_at) as report_date')
            ->selectRaw('COUNT(*) as transactions_count')
            ->selectRaw('SUM(CASE WHEN quantity_change > 0 THEN quantity_change * COALESCE(unit_cost, 0) ELSE 0 END) as inbound_value')
            ->selectRaw('SUM(CASE WHEN quantity_change < 0 THEN ABS(quantity_change) * COALESCE(unit_cost, 0) ELSE 0 END) as outbound_value')
            ->whereIn('branch_id', $branchIds)
            ->whereBetween('created_at', [$start, $end])
            ->groupBy(DB::raw('DATE(created_at)'))
            ->orderBy('report_date')
            ->get()
            ->keyBy('report_date');

        $trend = collect();
        $cursor = $start->startOfDay();

        while ($cursor->lte($end)) {
            $key = $cursor->toDateString();
            $row = $rows->get($key);

            $trend->push([
                'date' => $key,
                'label' => $cursor->format('d M'),
                'transactions_count' => (int) ($row->transactions_count ?? 0),
                'inbound_value' => round((float) ($row->inbound_value ?? 0), 2),
                'outbound_value' => round((float) ($row->outbound_value ?? 0), 2),
            ]);

            $cursor = $cursor->addDay();
        }

        return $trend->all();
    }

    /**
     * @param  Collection<int, array<string, mixed>>  $stockValueItems
     * @param  Collection<int, array<string, mixed>>  $lowStockItems
     * @param  Collection<int, array<string, mixed>>  $supplierOverview
     * @param  array<int, array<string, mixed>>  $topUsageIngredients
     * @param  array<int, array<string, mixed>>  $trend
     * @return array<string, mixed>|null
     */
    private function supplyChartPayload(
        string $chartKey,
        Collection $stockValueItems,
        Collection $lowStockItems,
        Collection $supplierOverview,
        array $topUsageIngredients,
        array $trend,
    ): ?array {
        $resolvedChart = $chartKey === 'auto'
            ? ($lowStockItems->isNotEmpty() ? 'low_stock' : 'stock_value')
            : $chartKey;

        return match ($resolvedChart) {
            'low_stock' => [
                'type' => 'bar',
                'title' => 'Low-stock ingredients',
                'description' => 'Current stock quantity for ingredients already below the minimum threshold.',
                'value_kind' => 'number',
                'data' => $lowStockItems
                    ->take(8)
                    ->map(fn (array $item): array => [
                        'label' => (string) $item['ingredient_name'],
                        'value' => (float) $item['stock_quantity'],
                        'secondary' => (float) $item['min_stock_level'],
                    ])
                    ->values()
                    ->all(),
            ],
            'movement_trend' => [
                'type' => 'line',
                'title' => 'Outbound stock value',
                'description' => 'Daily outbound, waste, and stock deduction value.',
                'value_kind' => 'currency',
                'data' => collect($trend)
                    ->map(fn (array $item): array => [
                        'label' => (string) $item['label'],
                        'value' => (float) $item['outbound_value'],
                    ])
                    ->values()
                    ->all(),
            ],
            'supplier_stock_value' => [
                'type' => 'bar',
                'title' => 'Stock value by supplier',
                'description' => 'Suppliers with the largest ingredient stock value.',
                'value_kind' => 'currency',
                'data' => $supplierOverview
                    ->take(8)
                    ->map(fn (array $item): array => [
                        'label' => (string) $item['supplier_name'],
                        'value' => (float) $item['stock_value'],
                    ])
                    ->values()
                    ->all(),
            ],
            'usage_cost' => [
                'type' => 'bar',
                'title' => 'Ingredient usage cost',
                'description' => 'Ingredients with the highest usage cost from completed orders.',
                'value_kind' => 'currency',
                'data' => collect($topUsageIngredients)
                    ->take(8)
                    ->map(fn (array $item): array => [
                        'label' => (string) $item['ingredient_name'],
                        'value' => (float) $item['total_cost'],
                    ])
                    ->values()
                    ->all(),
            ],
            'stock_value' => [
                'type' => 'bar',
                'title' => 'Ingredient stock value',
                'description' => 'Ingredients with the largest current stock value.',
                'value_kind' => 'currency',
                'data' => $stockValueItems
                    ->take(8)
                    ->map(fn (array $item): array => [
                        'label' => (string) $item['ingredient_name'],
                        'value' => (float) $item['stock_value'],
                    ])
                    ->values()
                    ->all(),
            ],
            default => null,
        };
    }

    /**
     * @param  Collection<int, Branch>  $branches
     */
    private function findBranchByName(Collection $branches, string $name): ?Branch
    {
        $lookup = Str::of($name)->lower()->trim()->toString();

        return $branches->first(function (Branch $branch) use ($lookup): bool {
            return Str::of($branch->name)->lower()->trim()->toString() === $lookup
                || Str::of($branch->slug)->lower()->trim()->toString() === $lookup;
        });
    }

    /**
     * @param  Collection<int, Branch>  $branches
     * @return array<int, array{id: int, name: string, currency_code: string|null}>
     */
    private function branchOptions(Collection $branches): array
    {
        return $branches
            ->map(fn (Branch $branch): array => [
                'id' => (int) $branch->id,
                'name' => $branch->name,
                'currency_code' => $branch->currency_code,
            ])
            ->values()
            ->all();
    }

    private function supplierNameExists(int $branchId, string $name, ?int $ignoreId = null): bool
    {
        return Supplier::query()
            ->where('branch_id', $branchId)
            ->whereRaw('LOWER(name) = ?', [Str::lower($name)])
            ->when($ignoreId !== null, fn (Builder $query) => $query->whereKeyNot($ignoreId))
            ->exists();
    }

    private function ingredientNameExists(int $branchId, string $name, ?int $ignoreId = null): bool
    {
        return Ingredient::query()
            ->where('branch_id', $branchId)
            ->whereRaw('LOWER(name) = ?', [Str::lower($name)])
            ->when($ignoreId !== null, fn (Builder $query) => $query->whereKeyNot($ignoreId))
            ->exists();
    }

    private function ingredientSkuExists(int $branchId, string $sku, ?int $ignoreId = null): bool
    {
        return Ingredient::query()
            ->where('branch_id', $branchId)
            ->whereRaw('LOWER(sku) = ?', [Str::lower($sku)])
            ->when($ignoreId !== null, fn (Builder $query) => $query->whereKeyNot($ignoreId))
            ->exists();
    }

    private function paymentTerms(mixed $value): ?string
    {
        $terms = $this->nullableString($value);

        return $terms !== null && in_array($terms, self::PAYMENT_TERMS, true)
            ? $terms
            : null;
    }

    private function stockTransactionType(mixed $value): ?StockTransactionType
    {
        $type = $this->nullableString($value);

        return $type === null ? null : StockTransactionType::tryFrom($type);
    }

    /**
     * @param  array<string, mixed>  $input
     * @param  array<int, string>  $fields
     */
    private function hasAnyUpdateField(array $input, array $fields): bool
    {
        foreach ($fields as $field) {
            if (array_key_exists($field, $input) && $input[$field] !== null) {
                return true;
            }
        }

        return false;
    }

    /**
     * @param  array<string, mixed>  $input
     */
    private function hasValue(array $input, string $key): bool
    {
        if (! array_key_exists($key, $input)) {
            return false;
        }

        $value = $input[$key];

        return $value !== null && (! is_string($value) || trim($value) !== '');
    }

    private function nullableString(mixed $value): ?string
    {
        if ($value === null) {
            return null;
        }

        $string = trim((string) $value);

        return $string === '' ? null : $string;
    }

    private function positiveInteger(mixed $value): ?int
    {
        if ($value === null || $value === '') {
            return null;
        }

        $integer = (int) $value;

        return $integer > 0 ? $integer : null;
    }

    private function decimalValue(mixed $value): ?float
    {
        if ($value === null || $value === '') {
            return null;
        }

        if (is_string($value)) {
            $value = trim(str_ireplace('rp', '', $value));
            $value = preg_replace('/\s+/', '', $value) ?? $value;

            if (preg_match('/^\d{1,3}(\.\d{3})+(,\d+)?$/', $value) === 1) {
                $value = str_replace(',', '.', str_replace('.', '', $value));
            } elseif (preg_match('/^\d{1,3}(,\d{3})+(\.\d+)?$/', $value) === 1) {
                $value = str_replace(',', '', $value);
            } elseif (str_contains($value, ',') && ! str_contains($value, '.')) {
                $value = str_replace(',', '.', $value);
            }
        }

        return round((float) $value, 3);
    }

    /**
     * @param  array<string, mixed>  $input
     */
    private function booleanValue(array $input, string $key, bool $default): bool
    {
        if (! array_key_exists($key, $input) || $input[$key] === null) {
            return $default;
        }

        $value = $input[$key];

        if (is_bool($value)) {
            return $value;
        }

        if (is_numeric($value)) {
            return (int) $value === 1;
        }

        return in_array(Str::lower(trim((string) $value)), ['1', 'true', 'yes', 'ya', 'aktif', 'active'], true);
    }

    /**
     * @param  array<int, string>  $missingFields
     * @param  array<string, mixed>  $details
     * @return array<string, mixed>
     */
    private function needsClarification(string $message, array $missingFields = [], array $details = []): array
    {
        return [
            'ok' => false,
            'needs_clarification' => true,
            'message' => $message,
            'missing_fields' => $missingFields,
            'details' => $details,
        ];
    }

    /**
     * @return array<string, mixed>
     */
    private function forbidden(string $message): array
    {
        return [
            'ok' => false,
            'forbidden' => true,
            'message' => $message,
        ];
    }

    /**
     * @return array<string, mixed>
     */
    private function error(string $message): array
    {
        return [
            'ok' => false,
            'message' => $message,
        ];
    }

    /**
     * @return array<string, mixed>
     */
    private function deleteBlocked(string $resource): array
    {
        return [
            'ok' => false,
            'confirmation_required' => true,
            'resource' => $resource,
            'message' => 'Supply chain delete was not executed from AI chat because it could remove stock or recipe data. Ask the owner to confirm and delete from the relevant page.',
        ];
    }

    /**
     * @param  array<string, mixed>  $details
     * @return array<string, mixed>
     */
    private function success(
        string $action,
        string $resource,
        int $id,
        string $name,
        string $message,
        string $url,
        array $details = [],
    ): array {
        return [
            'ok' => true,
            'action' => $action,
            'resource' => $resource,
            'id' => $id,
            'name' => $name,
            'url' => $url,
            'message' => $message,
            'details' => $details,
        ];
    }
}
