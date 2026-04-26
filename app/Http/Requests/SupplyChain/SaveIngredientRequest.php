<?php

namespace App\Http\Requests\SupplyChain;

use App\Models\Ingredient;
use App\Models\Supplier;
use Illuminate\Contracts\Validation\ValidationRule;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;
use Illuminate\Validation\Validator;

class SaveIngredientRequest extends FormRequest
{
    /**
     * Determine if the user is authorized to make this request.
     */
    public function authorize(): bool
    {
        /** @var Ingredient|null $ingredient */
        $ingredient = $this->route('ingredient');
        $branchId = $this->integer('branch_id') ?: $ingredient?->branch_id;

        return $branchId !== null
            && ($this->user()?->hasBranchPermission((int) $branchId, 'manage-supply-chain') ?? false);
    }

    /**
     * Prepare the request payload for validation.
     */
    protected function prepareForValidation(): void
    {
        $this->merge([
            'expiry_tracking' => $this->boolean('expiry_tracking'),
            'is_active' => $this->boolean('is_active', true),
        ]);
    }

    /**
     * Get the validation rules that apply to the request.
     *
     * @return array<string, ValidationRule|array<mixed>|string>
     */
    public function rules(): array
    {
        /** @var Ingredient|null $ingredient */
        $ingredient = $this->route('ingredient');
        $branchId = $this->integer('branch_id') ?: $ingredient?->branch_id;

        return [
            'branch_id' => ['required', 'integer', 'exists:branches,id'],
            'supplier_id' => ['nullable', 'integer', 'exists:suppliers,id'],
            'name' => ['required', 'string', 'max:160'],
            'sku' => [
                'nullable',
                'string',
                'max:80',
                Rule::unique('ingredients', 'sku')
                    ->ignore($ingredient?->id)
                    ->where(fn ($query) => $query->where('branch_id', $branchId)),
            ],
            'unit' => ['required', 'string', 'max:32'],
            'unit_cost' => ['required', 'numeric', 'min:0'],
            'min_stock_level' => ['required', 'numeric', 'min:0'],
            'reorder_quantity' => ['required', 'numeric', 'min:0'],
            'expiry_tracking' => ['required', 'boolean'],
            'is_active' => ['required', 'boolean'],
            'initial_stock_quantity' => [Rule::requiredIf($ingredient === null), 'nullable', 'numeric', 'min:0'],
        ];
    }

    /**
     * Configure validator rules that require cross-table checks.
     */
    public function withValidator(Validator $validator): void
    {
        $validator->after(function (Validator $validator): void {
            $supplierId = $this->integer('supplier_id');
            $branchId = $this->integer('branch_id');

            if ($supplierId <= 0) {
                return;
            }

            $belongsToBranch = Supplier::query()
                ->whereKey($supplierId)
                ->where('branch_id', $branchId)
                ->exists();

            if (! $belongsToBranch) {
                $validator->errors()->add('supplier_id', 'Supplier harus berasal dari cabang yang sama.');
            }
        });
    }
}
