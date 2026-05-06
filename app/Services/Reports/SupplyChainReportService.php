<?php

namespace App\Services\Reports;

use App\Enums\StockTransactionType;
use App\Models\Branch;
use App\Models\Ingredient;
use App\Models\MenuItem;
use App\Models\Order;
use App\Models\Recipe;
use App\Models\StockTransaction;
use App\Models\Supplier;
use App\Models\User;
use App\Support\PreferredBranchResolver;
use Carbon\Carbon;
use Carbon\CarbonInterface;
use Illuminate\Database\Eloquent\Relations\MorphTo;
use Illuminate\Http\Request;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;
use Throwable;

class SupplyChainReportService
{
    public function __construct(
        private readonly PreferredBranchResolver $preferredBranchResolver,
    ) {}

    /**
     * Build a supply chain report payload for the given branch and period.
     *
     * @return array<string, mixed>
     */
    public function buildReportPayload(
        User $user,
        Request $request,
        string $dateFromValue = '',
        string $dateToValue = '',
        bool $includeLedgerDetails = false,
    ): array {
        $branches = $this->accessibleBranches($user);

        abort_if($branches->isEmpty(), 403);
        $selectedBranchId = $this->preferredBranchResolver->resolve($request, $branches);

        /** @var Branch $selectedBranch */
        $selectedBranch = $branches->firstWhere('id', $selectedBranchId);

        $dateFrom = $this->resolveDate($dateFromValue, now()->subDays(29)->startOfDay());
        $dateTo = $this->resolveDate($dateToValue, now()->endOfDay(), false);

        if ($dateFrom->gt($dateTo)) {
            [$dateFrom, $dateTo] = [$dateTo->copy()->startOfDay(), $dateFrom->copy()->endOfDay()];
        }

        $ingredients = Ingredient::query()
            ->where('branch_id', $selectedBranchId)
            ->with('supplier:id,name')
            ->orderBy('name')
            ->get([
                'id',
                'branch_id',
                'supplier_id',
                'name',
                'unit',
                'unit_cost',
                'stock_quantity',
                'min_stock_level',
                'reorder_quantity',
                'is_active',
            ]);

        $totalIngredients = $ingredients->count();
        $activeIngredients = $ingredients->where('is_active', true)->count();

        $stockValueByIngredient = $ingredients
            ->map(function (Ingredient $ingredient): array {
                $stockQuantity = round((float) $ingredient->stock_quantity, 3);
                $unitCost = round((float) $ingredient->unit_cost, 2);

                return [
                    'ingredient_name' => $ingredient->name,
                    'supplier_name' => $ingredient->supplier?->name,
                    'unit' => $ingredient->unit,
                    'stock_quantity' => $stockQuantity,
                    'unit_cost' => $unitCost,
                    'stock_value' => round($stockQuantity * $unitCost, 2),
                ];
            })
            ->sortByDesc('stock_value')
            ->values();

        $stockValue = round((float) $stockValueByIngredient->sum('stock_value'), 2);

        $lowStockItems = $ingredients
            ->filter(fn (Ingredient $ingredient): bool => $ingredient->is_active && $this->isLowStock($ingredient))
            ->map(function (Ingredient $ingredient): array {
                $stockQuantity = round((float) $ingredient->stock_quantity, 3);
                $minStockLevel = round((float) $ingredient->min_stock_level, 3);
                $reorderQuantity = round((float) $ingredient->reorder_quantity, 3);
                $requiredGap = max(round($minStockLevel - $stockQuantity, 3), 0);
                $recommendedReorderQuantity = $reorderQuantity > 0
                    ? $reorderQuantity
                    : $requiredGap;
                $unitCost = round((float) $ingredient->unit_cost, 2);

                return [
                    'ingredient_name' => $ingredient->name,
                    'supplier_name' => $ingredient->supplier?->name,
                    'stock_quantity' => $stockQuantity,
                    'min_stock_level' => $minStockLevel,
                    'reorder_quantity' => $reorderQuantity,
                    'recommended_reorder_quantity' => round($recommendedReorderQuantity, 3),
                    'unit' => $ingredient->unit,
                    'unit_cost' => $unitCost,
                    'estimated_restock_value' => round($recommendedReorderQuantity * $unitCost, 2),
                ];
            })
            ->sortByDesc(function (array $item): float {
                $minStockLevel = (float) $item['min_stock_level'];
                $stockQuantity = (float) $item['stock_quantity'];

                if ($minStockLevel <= 0) {
                    return $stockQuantity <= 0 ? 999 : 0;
                }

                return round((($minStockLevel - $stockQuantity) / $minStockLevel) * 100, 2);
            })
            ->values();

        $estimatedRestockValue = round((float) $lowStockItems->sum('estimated_restock_value'), 2);

        $suppliers = Supplier::query()
            ->where('branch_id', $selectedBranchId)
            ->withCount('ingredients')
            ->with([
                'ingredients:id,supplier_id,stock_quantity,unit_cost,is_active',
            ])
            ->orderBy('name')
            ->get([
                'id',
                'name',
                'is_active',
            ]);

        $supplierOverview = $suppliers
            ->map(function (Supplier $supplier): array {
                $supplierStockValue = $supplier->ingredients->sum(function (Ingredient $ingredient): float {
                    return round((float) $ingredient->stock_quantity, 3) * round((float) $ingredient->unit_cost, 2);
                });

                return [
                    'supplier_name' => $supplier->name,
                    'is_active' => (bool) $supplier->is_active,
                    'ingredients_count' => (int) $supplier->ingredients_count,
                    'active_ingredients_count' => $supplier->ingredients->where('is_active', true)->count(),
                    'stock_value' => round((float) $supplierStockValue, 2),
                ];
            })
            ->sortByDesc('stock_value')
            ->values();

        $activeSuppliers = $supplierOverview->where('is_active', true)->count();

        $configuredRecipes = Recipe::query()
            ->where('branch_id', $selectedBranchId)
            ->count();

        $totalMenuItems = MenuItem::query()
            ->where('branch_id', $selectedBranchId)
            ->count();

        $menuRecipeCoverage = $totalMenuItems > 0
            ? round(($configuredRecipes / $totalMenuItems) * 100, 1)
            : 0.0;

        $transactionsPeriodQuery = StockTransaction::query()
            ->where('branch_id', $selectedBranchId)
            ->whereBetween('created_at', [$dateFrom, $dateTo]);

        $periodMovementSummary = (clone $transactionsPeriodQuery)
            ->selectRaw('COUNT(*) as total_transactions')
            ->selectRaw('SUM(CASE WHEN quantity_change > 0 THEN quantity_change * COALESCE(unit_cost, 0) ELSE 0 END) as inbound_value')
            ->selectRaw('SUM(CASE WHEN quantity_change < 0 THEN ABS(quantity_change) * COALESCE(unit_cost, 0) ELSE 0 END) as outbound_value')
            ->first();

        $periodTransactions = (int) ($periodMovementSummary?->total_transactions ?? 0);
        $periodInboundValue = round((float) ($periodMovementSummary?->inbound_value ?? 0), 2);
        $periodOutboundValue = round((float) ($periodMovementSummary?->outbound_value ?? 0), 2);

        $trendRows = (clone $transactionsPeriodQuery)
            ->selectRaw('DATE(created_at) as report_date')
            ->selectRaw('COUNT(*) as transactions_count')
            ->selectRaw('SUM(CASE WHEN quantity_change > 0 THEN quantity_change ELSE 0 END) as inbound_quantity')
            ->selectRaw('SUM(CASE WHEN quantity_change < 0 THEN ABS(quantity_change) ELSE 0 END) as outbound_quantity')
            ->selectRaw('SUM(CASE WHEN quantity_change > 0 THEN quantity_change * COALESCE(unit_cost, 0) ELSE 0 END) as inbound_value')
            ->selectRaw('SUM(CASE WHEN quantity_change < 0 THEN ABS(quantity_change) * COALESCE(unit_cost, 0) ELSE 0 END) as outbound_value')
            ->groupBy(DB::raw('DATE(created_at)'))
            ->orderBy('report_date')
            ->get()
            ->keyBy('report_date');

        $trend = collect();
        $cursor = $dateFrom->copy()->startOfDay();

        while ($cursor->lte($dateTo)) {
            $key = $cursor->toDateString();
            $row = $trendRows->get($key);

            $trend->push([
                'date' => $key,
                'label' => $cursor->translatedFormat('d M'),
                'transactions_count' => (int) ($row->transactions_count ?? 0),
                'inbound_quantity' => round((float) ($row->inbound_quantity ?? 0), 3),
                'outbound_quantity' => round((float) ($row->outbound_quantity ?? 0), 3),
                'inbound_value' => round((float) ($row->inbound_value ?? 0), 2),
                'outbound_value' => round((float) ($row->outbound_value ?? 0), 2),
            ]);

            $cursor = $cursor->addDay();
        }

        $movementTypeBreakdown = (clone $transactionsPeriodQuery)
            ->selectRaw('type, COUNT(*) as transactions_count')
            ->selectRaw('SUM(ABS(quantity_change)) as total_quantity')
            ->selectRaw('SUM(ABS(quantity_change) * COALESCE(unit_cost, 0)) as total_value')
            ->groupBy('type')
            ->orderByDesc('transactions_count')
            ->get()
            ->map(function ($row) use ($periodTransactions): array {
                $type = $row->type instanceof StockTransactionType
                    ? $row->type
                    : StockTransactionType::tryFrom((string) $row->type);
                $transactionsCount = (int) $row->transactions_count;

                return [
                    'type' => $type?->value ?? (string) $row->type,
                    'label' => $type?->label() ?? str($type?->value ?? (string) $row->type)->headline()->toString(),
                    'transactions_count' => $transactionsCount,
                    'share_percent' => $periodTransactions > 0
                        ? round(($transactionsCount / $periodTransactions) * 100, 1)
                        : 0.0,
                    'total_quantity' => round((float) ($row->total_quantity ?? 0), 3),
                    'total_value' => round((float) ($row->total_value ?? 0), 2),
                ];
            })
            ->values();

        $topUsageIngredients = StockTransaction::query()
            ->join('ingredients', 'ingredients.id', '=', 'stock_transactions.ingredient_id')
            ->where('stock_transactions.branch_id', $selectedBranchId)
            ->whereBetween('stock_transactions.created_at', [$dateFrom, $dateTo])
            ->where('stock_transactions.type', StockTransactionType::OrderDeduction->value)
            ->groupBy('stock_transactions.ingredient_id', 'ingredients.name', 'ingredients.unit')
            ->selectRaw('ingredients.name as ingredient_name')
            ->selectRaw('ingredients.unit as unit')
            ->selectRaw('SUM(ABS(stock_transactions.quantity_change)) as total_quantity')
            ->selectRaw('SUM(ABS(stock_transactions.quantity_change) * COALESCE(stock_transactions.unit_cost, 0)) as total_cost')
            ->orderByDesc('total_cost')
            ->limit(8)
            ->get()
            ->map(fn ($row): array => [
                'ingredient_name' => (string) $row->ingredient_name,
                'unit' => (string) $row->unit,
                'total_quantity' => round((float) $row->total_quantity, 3),
                'total_cost' => round((float) $row->total_cost, 2),
            ])
            ->values();

        $periodUsageCost = round((float) $topUsageIngredients->sum('total_cost'), 2);

        $latestTransactions = $this->mapStockTransactions(
            (clone $transactionsPeriodQuery)
                ->with([
                    'ingredient:id,name,unit',
                    'creator:id,name',
                    'reference' => function (MorphTo $morphTo): void {
                        $morphTo->morphWith([
                            Order::class => [],
                        ]);
                    },
                ])
                ->latest('created_at')
                ->take(12)
                ->get()
        );

        $ledgerDetails = $includeLedgerDetails
            ? $this->mapStockTransactions(
                (clone $transactionsPeriodQuery)
                    ->with([
                        'ingredient:id,name,unit',
                        'creator:id,name',
                        'reference' => function (MorphTo $morphTo): void {
                            $morphTo->morphWith([
                                Order::class => [],
                            ]);
                        },
                    ])
                    ->latest('created_at')
                    ->get()
            )
            : collect();

        $topStockValueIngredient = $stockValueByIngredient->first();
        $topUsageIngredient = $topUsageIngredients->first();
        $dominantMovementType = $movementTypeBreakdown->first();

        return [
            'branches' => $branches
                ->map(fn (Branch $branch): array => [
                    'id' => (int) $branch->id,
                    'name' => $branch->name,
                    'slug' => $branch->slug,
                    'currency_code' => $branch->currency_code,
                ])
                ->values()
                ->all(),
            'selectedBranch' => [
                'id' => (int) $selectedBranch->id,
                'name' => $selectedBranch->name,
                'slug' => $selectedBranch->slug,
                'currency_code' => $selectedBranch->currency_code,
            ],
            'filters' => [
                'branch_id' => $selectedBranchId,
                'date_from' => $dateFrom->toDateString(),
                'date_to' => $dateTo->toDateString(),
            ],
            'period_label' => sprintf('%s - %s', $dateFrom->translatedFormat('d M Y'), $dateTo->translatedFormat('d M Y')),
            'generated_at' => now()->translatedFormat('d M Y H:i'),
            'summary' => [
                'stock_value' => $stockValue,
                'total_ingredients' => $totalIngredients,
                'active_ingredients' => $activeIngredients,
                'low_stock_count' => $lowStockItems->count(),
                'active_suppliers' => $activeSuppliers,
                'configured_recipes' => $configuredRecipes,
                'total_menu_items' => $totalMenuItems,
                'menu_recipe_coverage' => $menuRecipeCoverage,
                'period_transactions' => $periodTransactions,
                'period_inbound_value' => $periodInboundValue,
                'period_outbound_value' => $periodOutboundValue,
                'period_usage_cost' => $periodUsageCost,
                'estimated_restock_value' => $estimatedRestockValue,
            ],
            'trend' => $trend->all(),
            'movementTypeBreakdown' => $movementTypeBreakdown->all(),
            'stockValueByIngredient' => $stockValueByIngredient->take(8)->all(),
            'topUsageIngredients' => $topUsageIngredients->all(),
            'lowStockItems' => $lowStockItems->take(12)->all(),
            'supplierOverview' => $supplierOverview->take(10)->all(),
            'latestTransactions' => $latestTransactions->all(),
            'ledgerDetails' => $ledgerDetails->all(),
            'insights' => [
                'top_stock_value_ingredient' => $topStockValueIngredient === null
                    ? null
                    : [
                        'ingredient_name' => $topStockValueIngredient['ingredient_name'],
                        'stock_value' => $topStockValueIngredient['stock_value'],
                    ],
                'top_usage_ingredient' => $topUsageIngredient === null
                    ? null
                    : [
                        'ingredient_name' => $topUsageIngredient['ingredient_name'],
                        'total_quantity' => $topUsageIngredient['total_quantity'],
                        'total_cost' => $topUsageIngredient['total_cost'],
                    ],
                'dominant_movement_type' => $dominantMovementType === null
                    ? null
                    : [
                        'label' => $dominantMovementType['label'],
                        'share_percent' => $dominantMovementType['share_percent'],
                        'total_value' => $dominantMovementType['total_value'],
                    ],
                'recipe_coverage' => [
                    'configured_recipes' => $configuredRecipes,
                    'total_menu_items' => $totalMenuItems,
                    'coverage_percent' => $menuRecipeCoverage,
                ],
            ],
        ];
    }

    /**
     * Get branches with supply chain access.
     *
     * @return Collection<int, Branch>
     */
    public function accessibleBranches(User $user): Collection
    {
        return $user->allAccessibleBranches()
            ->filter(fn (Branch $branch): bool => $user->hasBranchPermission((int) $branch->id, 'manage-supply-chain'))
            ->sortBy('name')
            ->values();
    }

    /**
     * @param  Collection<int, StockTransaction>  $transactions
     * @return Collection<int, array<string, mixed>>
     */
    private function mapStockTransactions(Collection $transactions): Collection
    {
        return $transactions
            ->map(function (StockTransaction $transaction): array {
                $type = $transaction->type instanceof StockTransactionType
                    ? $transaction->type
                    : StockTransactionType::tryFrom((string) $transaction->type);

                $referenceLabel = null;

                if ($transaction->reference instanceof Order) {
                    $referenceLabel = $transaction->reference->order_number;
                }

                return [
                    'ingredient_name' => $transaction->ingredient?->name ?? '-',
                    'ingredient_unit' => $transaction->ingredient?->unit ?? '-',
                    'type' => $type?->value ?? (string) $transaction->type,
                    'type_label' => $type?->label() ?? str((string) $transaction->type)->headline()->toString(),
                    'quantity_before' => round((float) $transaction->quantity_before, 3),
                    'quantity_change' => round((float) $transaction->quantity_change, 3),
                    'quantity_after' => round((float) $transaction->quantity_after, 3),
                    'unit_cost' => $transaction->unit_cost !== null ? round((float) $transaction->unit_cost, 2) : null,
                    'notes' => $transaction->notes,
                    'created_at' => $transaction->created_at?->toIso8601String(),
                    'created_by' => $transaction->creator?->name,
                    'reference_label' => $referenceLabel,
                ];
            })
            ->values();
    }

    private function isLowStock(Ingredient $ingredient): bool
    {
        return round((float) $ingredient->stock_quantity, 3) <= round((float) $ingredient->min_stock_level, 3);
    }

    private function resolveDate(string $value, CarbonInterface $fallback, bool $startOfDay = true): CarbonInterface
    {
        if ($value === '') {
            return $startOfDay ? $fallback->copy()->startOfDay() : $fallback->copy()->endOfDay();
        }

        try {
            $parsed = Carbon::createFromFormat('Y-m-d', $value);
        } catch (Throwable) {
            return $startOfDay ? $fallback->copy()->startOfDay() : $fallback->copy()->endOfDay();
        }

        if ($parsed === false) {
            return $startOfDay ? $fallback->copy()->startOfDay() : $fallback->copy()->endOfDay();
        }

        return $startOfDay ? $parsed->startOfDay() : $parsed->endOfDay();
    }
}
