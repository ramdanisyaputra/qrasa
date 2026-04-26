<?php

namespace App\Http\Controllers\SupplyChain;

use App\Enums\StockTransactionType;
use App\Http\Controllers\Controller;
use App\Models\Branch;
use App\Models\Ingredient;
use App\Models\Order;
use App\Models\StockTransaction;
use Illuminate\Database\Eloquent\Collection;
use Illuminate\Database\Eloquent\Relations\MorphTo;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Inertia\Inertia;
use Inertia\Response;

class StockTransactionController extends Controller
{
    /**
     * Get branches where the current user can manage supply chain.
     */
    private function getManageableBranches(): Collection
    {
        $user = Auth::user();

        if ($user === null) {
            return new Collection();
        }

        return $user
            ->accessibleBranchesQuery()
            ->orderBy('name')
            ->get(['id', 'name'])
            ->filter(fn (Branch $branch): bool => $user->hasBranchPermission($branch, 'manage-supply-chain'))
            ->values();
    }

    /**
     * Display stock ledger history for a branch.
     */
    public function index(Request $request): Response
    {
        $branches = $this->getManageableBranches();

        abort_if($branches->isEmpty(), 403);

        $selectedBranchId = $request->integer('branch_id');

        if (! $branches->contains(fn (Branch $branch) => $branch->id === $selectedBranchId)) {
            $selectedBranchId = (int) $branches->first()->id;
        }

        $availableIngredients = Ingredient::query()
            ->where('branch_id', $selectedBranchId)
            ->orderBy('name')
            ->get(['id', 'name', 'unit']);

        $selectedIngredientId = $request->integer('ingredient_id');

        if (! $availableIngredients->contains(fn (Ingredient $ingredient) => $ingredient->id === $selectedIngredientId)) {
            $selectedIngredientId = null;
        }

        $transactions = StockTransaction::query()
            ->where('branch_id', $selectedBranchId)
            ->when($selectedIngredientId !== null, fn ($query) => $query->where('ingredient_id', $selectedIngredientId))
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
            ->take(180)
            ->get()
            ->map(function (StockTransaction $transaction): array {
                $type = $transaction->type instanceof StockTransactionType
                    ? $transaction->type
                    : StockTransactionType::tryFrom((string) $transaction->type);

                $referenceLabel = null;

                if ($transaction->reference instanceof Order) {
                    $referenceLabel = $transaction->reference->order_number;
                }

                return [
                    'id' => (int) $transaction->id,
                    'ingredient_name' => $transaction->ingredient?->name,
                    'ingredient_unit' => $transaction->ingredient?->unit,
                    'type' => $type?->value ?? (string) $transaction->type,
                    'type_label' => $type?->label() ?? str((string) $transaction->type)->headline()->toString(),
                    'quantity_before' => round((float) $transaction->quantity_before, 3),
                    'quantity_change' => round((float) $transaction->quantity_change, 3),
                    'quantity_after' => round((float) $transaction->quantity_after, 3),
                    'unit_cost' => $transaction->unit_cost !== null ? round((float) $transaction->unit_cost, 2) : null,
                    'notes' => $transaction->notes,
                    'created_at' => $transaction->created_at?->toIso8601String(),
                    'created_by' => $transaction->creator?->name,
                    'reference_type' => $transaction->reference_type ? class_basename($transaction->reference_type) : null,
                    'reference_label' => $referenceLabel,
                ];
            })
            ->values();

        return Inertia::render('supply-chain/stock-transactions/index', [
            'branches' => $branches
                ->map(fn (Branch $branch) => [
                    'id' => (int) $branch->id,
                    'name' => $branch->name,
                ])
                ->values(),
            'selectedBranchId' => $selectedBranchId,
            'selectedIngredientId' => $selectedIngredientId,
            'ingredients' => $availableIngredients
                ->map(fn (Ingredient $ingredient) => [
                    'id' => (int) $ingredient->id,
                    'name' => $ingredient->name,
                    'unit' => $ingredient->unit,
                ])
                ->values(),
            'transactions' => $transactions,
            'metrics' => [
                'total' => $transactions->count(),
                'manual_adjustments' => $transactions->where('type', StockTransactionType::ManualAdjust->value)->count(),
                'order_deductions' => $transactions->where('type', StockTransactionType::OrderDeduction->value)->count(),
            ],
        ]);
    }
}
