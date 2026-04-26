<?php

namespace App\Services;

use App\Enums\OrderStatus;
use App\Enums\StockTransactionType;
use App\Events\LowStockDetected;
use App\Models\Ingredient;
use App\Models\Order;
use App\Models\StockTransaction;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Facades\DB;

class InventoryLedgerService
{
    public function __construct(
        private readonly RecipeService $recipeService,
    ) {}

    /**
     * Record a manual stock adjustment while preserving an audit trail.
     */
    public function recordManualAdjustment(
        Ingredient $ingredient,
        float $quantityChange,
        ?string $notes = null,
        ?int $createdByUserId = null,
    ): StockTransaction {
        $lowStockIngredient = null;

        $transaction = DB::transaction(function () use ($ingredient, $quantityChange, $notes, $createdByUserId, &$lowStockIngredient): StockTransaction {
            /** @var Ingredient $lockedIngredient */
            $lockedIngredient = Ingredient::query()
                ->lockForUpdate()
                ->findOrFail($ingredient->id);

            $transaction = $this->recordChange(
                ingredient: $lockedIngredient,
                type: StockTransactionType::ManualAdjust,
                quantityChange: $quantityChange,
                reference: null,
                notes: $notes,
                createdByUserId: $createdByUserId,
            );

            if ($this->isLowStock($lockedIngredient)) {
                $lowStockIngredient = $lockedIngredient->fresh();
            }

            return $transaction;
        });

        if ($lowStockIngredient instanceof Ingredient) {
            event(new LowStockDetected($lowStockIngredient));
        }

        return $transaction;
    }

    /**
     * Deduct ingredient inventory for a completed order based on recipes.
     */
    public function recordOrderDeduction(Order $order): void
    {
        $lowStockIngredients = [];

        DB::transaction(function () use ($order, &$lowStockIngredients): void {
            /** @var Order $lockedOrder */
            $lockedOrder = Order::query()
                ->lockForUpdate()
                ->with([
                    'items.menuItem.recipe.ingredients.ingredient',
                ])
                ->findOrFail($order->id);

            if ($lockedOrder->ingredient_inventory_deducted_at !== null) {
                return;
            }

            if (OrderStatus::tryFrom($lockedOrder->status) !== OrderStatus::Completed) {
                return;
            }

            $requirements = [];

            foreach ($lockedOrder->items as $orderItem) {
                if ($orderItem->menuItem === null) {
                    continue;
                }

                foreach ($this->recipeService->calculateIngredientNeed($orderItem->menuItem, (int) $orderItem->quantity) as $line) {
                    $ingredientId = (int) $line['ingredient_id'];

                    if (! isset($requirements[$ingredientId])) {
                        $requirements[$ingredientId] = [
                            'quantity' => 0.0,
                            'ingredient_id' => $ingredientId,
                        ];
                    }

                    $requirements[$ingredientId]['quantity'] = round(
                        (float) $requirements[$ingredientId]['quantity'] + (float) $line['quantity'],
                        3,
                    );
                }
            }

            if ($requirements !== []) {
                $lockedIngredients = Ingredient::query()
                    ->whereIn('id', array_keys($requirements))
                    ->lockForUpdate()
                    ->get()
                    ->keyBy('id');

                foreach ($requirements as $ingredientId => $requirement) {
                    /** @var Ingredient|null $ingredient */
                    $ingredient = $lockedIngredients->get($ingredientId);

                    if ($ingredient === null) {
                        continue;
                    }

                    $this->recordChange(
                        ingredient: $ingredient,
                        type: StockTransactionType::OrderDeduction,
                        quantityChange: -1 * (float) $requirement['quantity'],
                        reference: $lockedOrder,
                        notes: sprintf('Pengurangan otomatis untuk order %s.', $lockedOrder->order_number),
                        createdByUserId: null,
                    );

                    if ($this->isLowStock($ingredient)) {
                        $lowStockIngredients[$ingredient->id] = $ingredient->fresh();
                    }
                }
            }

            $lockedOrder->update([
                'ingredient_inventory_deducted_at' => now(),
            ]);
        });

        foreach ($lowStockIngredients as $ingredient) {
            if ($ingredient instanceof Ingredient) {
                event(new LowStockDetected($ingredient));
            }
        }
    }

    /**
     * Persist a stock mutation and its ledger row.
     */
    private function recordChange(
        Ingredient $ingredient,
        StockTransactionType $type,
        float $quantityChange,
        ?Model $reference = null,
        ?string $notes = null,
        ?int $createdByUserId = null,
    ): StockTransaction {
        $quantityBefore = round((float) $ingredient->stock_quantity, 3);
        $normalizedChange = round($quantityChange, 3);
        $quantityAfter = round($quantityBefore + $normalizedChange, 3);

        $ingredient->update([
            'stock_quantity' => $quantityAfter,
        ]);

        return StockTransaction::query()->create([
            'user_id' => $ingredient->user_id,
            'branch_id' => $ingredient->branch_id,
            'ingredient_id' => $ingredient->id,
            'type' => $type->value,
            'reference_type' => $reference ? $reference->getMorphClass() : null,
            'reference_id' => $reference?->getKey(),
            'quantity_before' => $quantityBefore,
            'quantity_change' => $normalizedChange,
            'quantity_after' => $quantityAfter,
            'unit_cost' => $ingredient->unit_cost,
            'notes' => $notes,
            'created_by' => $createdByUserId,
            'created_at' => now(),
        ]);
    }

    /**
     * Determine if the ingredient is at or below its low-stock threshold.
     */
    private function isLowStock(Ingredient $ingredient): bool
    {
        return round((float) $ingredient->stock_quantity, 3) <= round((float) $ingredient->min_stock_level, 3);
    }
}
