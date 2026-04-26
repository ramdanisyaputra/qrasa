<?php

namespace App\Http\Controllers\SupplyChain;

use App\Http\Controllers\Controller;
use App\Http\Requests\SupplyChain\AdjustIngredientStockRequest;
use App\Http\Requests\SupplyChain\SaveIngredientRequest;
use App\Models\Branch;
use App\Models\Ingredient;
use App\Models\Supplier;
use App\Services\InventoryLedgerService;
use Illuminate\Database\Eloquent\Collection;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Inertia\Inertia;
use Inertia\Response;

class IngredientController extends Controller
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
            ->get(['id', 'name', 'user_id'])
            ->filter(fn (Branch $branch): bool => $user->hasBranchPermission($branch, 'manage-supply-chain'))
            ->values();
    }

    /**
     * Display ingredient inventory page.
     */
    public function index(Request $request): Response
    {
        $branches = $this->getManageableBranches();

        abort_if($branches->isEmpty(), 403);

        $selectedBranchId = $request->integer('branch_id');

        if (! $branches->contains(fn (Branch $branch) => $branch->id === $selectedBranchId)) {
            $selectedBranchId = (int) $branches->first()->id;
        }

        $ingredients = Ingredient::query()
            ->where('branch_id', $selectedBranchId)
            ->with('supplier:id,name')
            ->orderByDesc('is_active')
            ->orderBy('name')
            ->get()
            ->map(function (Ingredient $ingredient): array {
                $stockQuantity = round((float) $ingredient->stock_quantity, 3);
                $minStockLevel = round((float) $ingredient->min_stock_level, 3);

                return [
                    'id' => (int) $ingredient->id,
                    'branch_id' => (int) $ingredient->branch_id,
                    'supplier_id' => $ingredient->supplier_id ? (int) $ingredient->supplier_id : null,
                    'supplier_name' => $ingredient->supplier?->name,
                    'name' => $ingredient->name,
                    'sku' => $ingredient->sku,
                    'unit' => $ingredient->unit,
                    'unit_cost' => round((float) $ingredient->unit_cost, 2),
                    'stock_quantity' => $stockQuantity,
                    'min_stock_level' => $minStockLevel,
                    'reorder_quantity' => round((float) $ingredient->reorder_quantity, 3),
                    'expiry_tracking' => (bool) $ingredient->expiry_tracking,
                    'is_active' => (bool) $ingredient->is_active,
                    'is_low_stock' => $stockQuantity <= $minStockLevel,
                    'stock_value' => round($stockQuantity * (float) $ingredient->unit_cost, 2),
                    'created_at' => $ingredient->created_at?->toIso8601String(),
                ];
            })
            ->values();

        $suppliers = Supplier::query()
            ->where('branch_id', $selectedBranchId)
            ->where('is_active', true)
            ->orderBy('name')
            ->get(['id', 'name'])
            ->map(fn (Supplier $supplier) => [
                'id' => (int) $supplier->id,
                'name' => $supplier->name,
            ])
            ->values();

        return Inertia::render('supply-chain/ingredients/index', [
            'branches' => $branches
                ->map(fn (Branch $branch) => [
                    'id' => (int) $branch->id,
                    'name' => $branch->name,
                ])
                ->values(),
            'selectedBranchId' => $selectedBranchId,
            'suppliers' => $suppliers,
            'ingredients' => $ingredients,
            'metrics' => [
                'total' => $ingredients->count(),
                'low_stock' => $ingredients->where('is_low_stock', true)->count(),
                'active' => $ingredients->where('is_active', true)->count(),
                'stock_value' => round((float) $ingredients->sum('stock_value'), 2),
            ],
        ]);
    }

    /**
     * Store a new ingredient.
     */
    public function store(
        SaveIngredientRequest $request,
        InventoryLedgerService $inventoryLedgerService,
    ): RedirectResponse {
        $payload = $request->validated();
        $branch = Branch::query()->findOrFail((int) $payload['branch_id']);

        abort_unless($request->user()?->hasBranchPermission($branch, 'manage-supply-chain'), 403);

        $initialStockQuantity = round((float) ($payload['initial_stock_quantity'] ?? 0), 3);

        $ingredient = Ingredient::query()->create([
            'user_id' => $branch->user_id,
            'branch_id' => $branch->id,
            'supplier_id' => $payload['supplier_id'] ?? null,
            'name' => $payload['name'],
            'sku' => $payload['sku'] ?? null,
            'unit' => $payload['unit'],
            'unit_cost' => $payload['unit_cost'],
            'stock_quantity' => 0,
            'min_stock_level' => $payload['min_stock_level'],
            'reorder_quantity' => $payload['reorder_quantity'],
            'expiry_tracking' => $payload['expiry_tracking'],
            'is_active' => $payload['is_active'],
        ]);

        if ($initialStockQuantity > 0) {
            $inventoryLedgerService->recordManualAdjustment(
                ingredient: $ingredient,
                quantityChange: $initialStockQuantity,
                notes: 'Stok awal bahan baku.',
                createdByUserId: $request->user()?->id,
            );
        }

        Inertia::flash('toast', [
            'type' => 'success',
            'message' => 'Bahan baku berhasil ditambahkan.',
        ]);

        return to_route('supply-chain.ingredients.index', [
            'branch_id' => $branch->id,
        ]);
    }

    /**
     * Update the specified ingredient.
     */
    public function update(SaveIngredientRequest $request, Ingredient $ingredient): RedirectResponse
    {
        abort_unless($request->user()?->hasBranchPermission((int) $ingredient->branch_id, 'manage-supply-chain'), 403);

        $payload = $request->validated();
        $branch = Branch::query()->findOrFail((int) $payload['branch_id']);

        abort_unless($request->user()?->hasBranchPermission($branch, 'manage-supply-chain'), 403);

        $ingredient->update([
            'user_id' => $branch->user_id,
            'branch_id' => $branch->id,
            'supplier_id' => $payload['supplier_id'] ?? null,
            'name' => $payload['name'],
            'sku' => $payload['sku'] ?? null,
            'unit' => $payload['unit'],
            'unit_cost' => $payload['unit_cost'],
            'min_stock_level' => $payload['min_stock_level'],
            'reorder_quantity' => $payload['reorder_quantity'],
            'expiry_tracking' => $payload['expiry_tracking'],
            'is_active' => $payload['is_active'],
        ]);

        Inertia::flash('toast', [
            'type' => 'success',
            'message' => 'Bahan baku berhasil diperbarui.',
        ]);

        return to_route('supply-chain.ingredients.index', [
            'branch_id' => $branch->id,
        ]);
    }

    /**
     * Record a manual stock adjustment.
     */
    public function adjustStock(
        AdjustIngredientStockRequest $request,
        Ingredient $ingredient,
        InventoryLedgerService $inventoryLedgerService,
    ): RedirectResponse {
        $inventoryLedgerService->recordManualAdjustment(
            ingredient: $ingredient,
            quantityChange: (float) $request->validated('quantity_change'),
            notes: $request->validated('notes'),
            createdByUserId: $request->user()?->id,
        );

        Inertia::flash('toast', [
            'type' => 'success',
            'message' => 'Stok bahan baku berhasil disesuaikan.',
        ]);

        return to_route('supply-chain.ingredients.index', [
            'branch_id' => $ingredient->branch_id,
        ]);
    }

    /**
     * Remove the specified ingredient when it has no stock history or recipe usage.
     */
    public function destroy(Request $request, Ingredient $ingredient): RedirectResponse
    {
        abort_unless($request->user()?->hasBranchPermission((int) $ingredient->branch_id, 'manage-supply-chain'), 403);

        if ($ingredient->recipeIngredients()->exists() || $ingredient->stockTransactions()->exists()) {
            Inertia::flash('toast', [
                'type' => 'error',
                'message' => 'Bahan baku ini sudah dipakai di resep atau punya riwayat mutasi stok. Nonaktifkan saja bila tidak dipakai lagi.',
            ]);

            return to_route('supply-chain.ingredients.index', [
                'branch_id' => $ingredient->branch_id,
            ]);
        }

        $branchId = (int) $ingredient->branch_id;
        $ingredient->delete();

        Inertia::flash('toast', [
            'type' => 'success',
            'message' => 'Bahan baku berhasil dihapus.',
        ]);

        return to_route('supply-chain.ingredients.index', [
            'branch_id' => $branchId,
        ]);
    }
}
