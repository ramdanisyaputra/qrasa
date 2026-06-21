<?php

namespace App\Imports\SupplyChain;

use App\Models\Branch;
use App\Models\Ingredient;
use App\Models\Supplier;
use App\Services\InventoryLedgerService;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Maatwebsite\Excel\Concerns\SkipsEmptyRows;
use Maatwebsite\Excel\Concerns\ToCollection;
use Maatwebsite\Excel\Concerns\WithHeadingRow;
use Throwable;

class IngredientsImport implements SkipsEmptyRows, ToCollection, WithHeadingRow
{
    private int $created = 0;

    private int $updated = 0;

    private int $skipped = 0;

    /**
     * @var array<int, string>
     */
    private array $errors = [];

    public function __construct(
        private readonly Branch $branch,
        private readonly InventoryLedgerService $inventoryLedgerService,
        private readonly ?int $createdByUserId,
    ) {}

    /**
     * @param  Collection<int, Collection<string, mixed>>  $collection
     */
    public function collection(Collection $collection): void
    {
        foreach ($collection as $index => $row) {
            $rowNumber = $index + 2;

            if (! $row instanceof Collection) {
                $this->skip($rowNumber, 'Row could not be read.');

                continue;
            }

            try {
                $this->importRow($row->all(), $rowNumber);
            } catch (Throwable $exception) {
                report($exception);

                $this->skip($rowNumber, 'Unexpected import error.');
            }
        }
    }

    /**
     * @return array{created:int, updated:int, skipped:int, errors:array<int, string>}
     */
    public function result(): array
    {
        return [
            'created' => $this->created,
            'updated' => $this->updated,
            'skipped' => $this->skipped,
            'errors' => $this->errors,
        ];
    }

    /**
     * @param  array<string, mixed>  $row
     */
    private function importRow(array $row, int $rowNumber): void
    {
        $name = $this->stringValue($this->value($row, ['name', 'ingredient_name', 'bahan', 'nama_bahan']));

        if ($name === null) {
            $this->skip($rowNumber, 'Ingredient name is required.');

            return;
        }

        if (Str::length($name) > 160) {
            $this->skip($rowNumber, 'Ingredient name is too long.');

            return;
        }

        $sku = $this->stringValue($this->value($row, ['sku', 'kode', 'code']));
        if ($sku !== null && Str::length($sku) > 80) {
            $this->skip($rowNumber, 'SKU is too long.');

            return;
        }

        $ingredient = $this->findExistingIngredient($name, $sku);
        $supplier = $this->resolveSupplier($row);

        if (is_string($supplier)) {
            $this->skip($rowNumber, $supplier);

            return;
        }

        $unit = $this->stringValue($this->value($row, ['unit', 'satuan', 'stock_unit']));
        if ($ingredient === null && $unit === null) {
            $this->skip($rowNumber, 'Unit is required for new ingredients.');

            return;
        }

        if ($unit !== null && Str::length($unit) > 32) {
            $this->skip($rowNumber, 'Unit is too long.');

            return;
        }

        $unitCost = $this->decimalValue($this->value($row, ['unit_cost', 'cost', 'harga_satuan', 'biaya_satuan']));
        $minStockLevel = $this->decimalValue($this->value($row, ['min_stock_level', 'minimum_stock', 'minimum_level', 'batas_minimum']));
        $reorderQuantity = $this->decimalValue($this->value($row, ['reorder_quantity', 'quantity_reorder', 'restock_quantity', 'jumlah_reorder']));
        $targetStock = $this->decimalValue($this->value($row, ['stock_quantity', 'current_stock', 'stok', 'stok_saat_ini']));

        if ($this->hasInvalidNegative($unitCost, $minStockLevel, $reorderQuantity, $targetStock)) {
            $this->skip($rowNumber, 'Numeric values cannot be negative.');

            return;
        }

        $expiryTracking = $this->booleanValue($this->value($row, ['expiry_tracking', 'track_expiry', 'kadaluarsa']));
        $isActive = $this->booleanValue($this->value($row, ['is_active', 'active', 'aktif']));

        if ($ingredient === null) {
            $this->createIngredient(
                name: $name,
                sku: $sku,
                supplier: $supplier,
                unit: $unit,
                unitCost: $unitCost,
                minStockLevel: $minStockLevel,
                reorderQuantity: $reorderQuantity,
                expiryTracking: $expiryTracking,
                isActive: $isActive,
                targetStock: $targetStock,
            );

            return;
        }

        $this->updateIngredient(
            ingredient: $ingredient,
            row: $row,
            name: $name,
            sku: $sku,
            supplier: $supplier,
            unit: $unit,
            unitCost: $unitCost,
            minStockLevel: $minStockLevel,
            reorderQuantity: $reorderQuantity,
            expiryTracking: $expiryTracking,
            isActive: $isActive,
            targetStock: $targetStock,
            rowNumber: $rowNumber,
        );
    }

    private function createIngredient(
        string $name,
        ?string $sku,
        ?Supplier $supplier,
        string $unit,
        ?float $unitCost,
        ?float $minStockLevel,
        ?float $reorderQuantity,
        ?bool $expiryTracking,
        ?bool $isActive,
        ?float $targetStock,
    ): void {
        DB::transaction(function () use (
            $name,
            $sku,
            $supplier,
            $unit,
            $unitCost,
            $minStockLevel,
            $reorderQuantity,
            $expiryTracking,
            $isActive,
            $targetStock,
        ): void {
            $ingredient = Ingredient::query()->create([
                'user_id' => $this->branch->user_id,
                'branch_id' => $this->branch->id,
                'supplier_id' => $supplier?->id,
                'name' => $name,
                'sku' => $sku,
                'unit' => $unit,
                'unit_cost' => $unitCost ?? 0,
                'stock_quantity' => 0,
                'min_stock_level' => $minStockLevel ?? 0,
                'reorder_quantity' => $reorderQuantity ?? 0,
                'expiry_tracking' => $expiryTracking ?? false,
                'is_active' => $isActive ?? true,
            ]);

            if ($targetStock !== null && round($targetStock, 3) !== 0.0) {
                $this->inventoryLedgerService->recordManualAdjustment(
                    ingredient: $ingredient,
                    quantityChange: round($targetStock, 3),
                    notes: __('Ingredient stock imported from spreadsheet.'),
                    createdByUserId: $this->createdByUserId,
                );
            }

            $this->created++;
        });
    }

    /**
     * @param  array<string, mixed>  $row
     */
    private function updateIngredient(
        Ingredient $ingredient,
        array $row,
        string $name,
        ?string $sku,
        ?Supplier $supplier,
        ?string $unit,
        ?float $unitCost,
        ?float $minStockLevel,
        ?float $reorderQuantity,
        ?bool $expiryTracking,
        ?bool $isActive,
        ?float $targetStock,
        int $rowNumber,
    ): void {
        if ($sku !== null && $this->skuBelongsToAnotherIngredient($sku, (int) $ingredient->id)) {
            $this->skip($rowNumber, 'SKU is already used by another ingredient in this branch.');

            return;
        }

        DB::transaction(function () use (
            $ingredient,
            $row,
            $name,
            $sku,
            $supplier,
            $unit,
            $unitCost,
            $minStockLevel,
            $reorderQuantity,
            $expiryTracking,
            $isActive,
            $targetStock,
        ): void {
            $updates = [
                'name' => $name,
            ];

            if ($this->hasAnyHeading($row, ['sku', 'kode', 'code'])) {
                $updates['sku'] = $sku;
            }

            if ($this->hasAnyHeading($row, ['supplier_id', 'supplier', 'supplier_name', 'primary_supplier', 'pemasok'])) {
                $updates['supplier_id'] = $supplier?->id;
            }

            if ($unit !== null) {
                $updates['unit'] = $unit;
            }

            if ($unitCost !== null) {
                $updates['unit_cost'] = $unitCost;
            }

            if ($minStockLevel !== null) {
                $updates['min_stock_level'] = $minStockLevel;
            }

            if ($reorderQuantity !== null) {
                $updates['reorder_quantity'] = $reorderQuantity;
            }

            if ($expiryTracking !== null) {
                $updates['expiry_tracking'] = $expiryTracking;
            }

            if ($isActive !== null) {
                $updates['is_active'] = $isActive;
            }

            $ingredient->update($updates);

            if ($targetStock !== null) {
                $currentStock = round((float) $ingredient->fresh()->stock_quantity, 3);
                $quantityChange = round($targetStock - $currentStock, 3);

                if ($quantityChange !== 0.0) {
                    $this->inventoryLedgerService->recordManualAdjustment(
                        ingredient: $ingredient,
                        quantityChange: $quantityChange,
                        notes: __('Ingredient stock imported from spreadsheet.'),
                        createdByUserId: $this->createdByUserId,
                    );
                }
            }

            $this->updated++;
        });
    }

    private function findExistingIngredient(string $name, ?string $sku): ?Ingredient
    {
        if ($sku !== null) {
            $ingredient = Ingredient::query()
                ->where('branch_id', $this->branch->id)
                ->whereRaw('LOWER(sku) = ?', [Str::lower($sku)])
                ->first();

            if ($ingredient instanceof Ingredient) {
                return $ingredient;
            }
        }

        return Ingredient::query()
            ->where('branch_id', $this->branch->id)
            ->whereRaw('LOWER(name) = ?', [Str::lower($name)])
            ->first();
    }

    /**
     * @param  array<string, mixed>  $row
     */
    private function resolveSupplier(array $row): Supplier|string|null
    {
        $supplierId = $this->integerValue($this->value($row, ['supplier_id']));

        if ($supplierId !== null) {
            $supplier = Supplier::query()
                ->where('branch_id', $this->branch->id)
                ->whereKey($supplierId)
                ->first();

            return $supplier instanceof Supplier
                ? $supplier
                : 'Supplier ID was not found in this branch.';
        }

        $supplierName = $this->stringValue($this->value($row, ['supplier', 'supplier_name', 'primary_supplier', 'pemasok']));

        if ($supplierName === null) {
            return null;
        }

        $supplier = Supplier::query()
            ->where('branch_id', $this->branch->id)
            ->whereRaw('LOWER(name) = ?', [Str::lower($supplierName)])
            ->first();

        return $supplier instanceof Supplier
            ? $supplier
            : "Supplier {$supplierName} was not found in this branch.";
    }

    private function skuBelongsToAnotherIngredient(string $sku, int $ingredientId): bool
    {
        return Ingredient::query()
            ->where('branch_id', $this->branch->id)
            ->whereRaw('LOWER(sku) = ?', [Str::lower($sku)])
            ->whereKeyNot($ingredientId)
            ->exists();
    }

    private function hasInvalidNegative(?float ...$values): bool
    {
        foreach ($values as $value) {
            if ($value !== null && $value < 0) {
                return true;
            }
        }

        return false;
    }

    /**
     * @param  array<string, mixed>  $row
     * @param  array<int, string>  $keys
     */
    private function value(array $row, array $keys): mixed
    {
        foreach ($keys as $key) {
            if (array_key_exists($key, $row) && $row[$key] !== null && (is_bool($row[$key]) || trim((string) $row[$key]) !== '')) {
                return $row[$key];
            }
        }

        return null;
    }

    /**
     * @param  array<string, mixed>  $row
     * @param  array<int, string>  $keys
     */
    private function hasAnyHeading(array $row, array $keys): bool
    {
        foreach ($keys as $key) {
            if (array_key_exists($key, $row)) {
                return true;
            }
        }

        return false;
    }

    private function stringValue(mixed $value): ?string
    {
        if ($value === null) {
            return null;
        }

        $value = trim((string) $value);

        return $value === '' ? null : $value;
    }

    private function integerValue(mixed $value): ?int
    {
        if ($value === null || trim((string) $value) === '') {
            return null;
        }

        $value = filter_var($value, FILTER_VALIDATE_INT);

        return $value === false ? null : (int) $value;
    }

    private function decimalValue(mixed $value): ?float
    {
        if ($value === null || (is_string($value) && trim($value) === '')) {
            return null;
        }

        if (is_int($value) || is_float($value)) {
            return round((float) $value, 3);
        }

        $normalizedValue = trim(str_ireplace('rp', '', (string) $value));
        $normalizedValue = preg_replace('/\s+/', '', $normalizedValue) ?? $normalizedValue;

        if ($normalizedValue === '') {
            return null;
        }

        if (preg_match('/^\d{1,3}(\.\d{3})+(,\d+)?$/', $normalizedValue) === 1) {
            $normalizedValue = str_replace(',', '.', str_replace('.', '', $normalizedValue));
        } elseif (preg_match('/^\d{1,3}(,\d{3})+(\.\d+)?$/', $normalizedValue) === 1) {
            $normalizedValue = str_replace(',', '', $normalizedValue);
        } elseif (str_contains($normalizedValue, ',') && ! str_contains($normalizedValue, '.')) {
            $normalizedValue = str_replace(',', '.', $normalizedValue);
        }

        return is_numeric($normalizedValue)
            ? round((float) $normalizedValue, 3)
            : null;
    }

    private function booleanValue(mixed $value): ?bool
    {
        if (is_bool($value)) {
            return $value;
        }

        if ($value === null || trim((string) $value) === '') {
            return null;
        }

        $normalizedValue = Str::lower(trim((string) $value));

        return match ($normalizedValue) {
            '1', 'true', 'yes', 'y', 'aktif', 'active', 'ya', 'iya' => true,
            '0', 'false', 'no', 'n', 'nonaktif', 'inactive', 'tidak' => false,
            default => null,
        };
    }

    private function skip(int $rowNumber, string $message): void
    {
        $this->skipped++;

        if (count($this->errors) < 10) {
            $this->errors[] = "Row {$rowNumber}: {$message}";
        }
    }
}
