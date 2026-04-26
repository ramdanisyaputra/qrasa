<?php

namespace App\Http\Requests\SupplyChain;

use App\Models\Ingredient;
use App\Models\MenuItem;
use Illuminate\Contracts\Validation\ValidationRule;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Validator;

class SaveRecipeRequest extends FormRequest
{
    /**
     * Determine if the user is authorized to make this request.
     */
    public function authorize(): bool
    {
        /** @var MenuItem|null $menuItem */
        $menuItem = $this->route('menu_item');

        return $menuItem !== null
            && ($this->user()?->hasBranchPermission((int) $menuItem->branch_id, 'manage-supply-chain') ?? false);
    }

    /**
     * Get the validation rules that apply to the request.
     *
     * @return array<string, ValidationRule|array<mixed>|string>
     */
    public function rules(): array
    {
        return [
            'yield_quantity' => ['required', 'numeric', 'gt:0'],
            'notes' => ['nullable', 'string', 'max:2000'],
            'ingredients' => ['required', 'array', 'min:1'],
            'ingredients.*.ingredient_id' => ['required', 'integer', 'exists:ingredients,id'],
            'ingredients.*.quantity' => ['required', 'numeric', 'gt:0'],
            'ingredients.*.unit' => ['required', 'string', 'max:32'],
            'ingredients.*.conversion_factor' => ['required', 'numeric', 'gt:0'],
            'ingredients.*.waste_factor' => ['nullable', 'numeric', 'between:0,1'],
        ];
    }

    /**
     * Apply branch-scoped validations after the base rules pass.
     */
    public function withValidator(Validator $validator): void
    {
        $validator->after(function (Validator $validator): void {
            /** @var MenuItem|null $menuItem */
            $menuItem = $this->route('menu_item');

            if ($menuItem === null) {
                return;
            }

            $ingredientIds = collect($this->input('ingredients', []))
                ->pluck('ingredient_id')
                ->filter()
                ->map(fn ($ingredientId): int => (int) $ingredientId)
                ->values();

            if ($ingredientIds->duplicates()->isNotEmpty()) {
                $validator->errors()->add('ingredients', 'Setiap bahan baku hanya boleh dipakai satu kali dalam satu resep.');
            }

            if ($ingredientIds->isEmpty()) {
                return;
            }

            $branchIdsByIngredient = Ingredient::query()
                ->whereIn('id', $ingredientIds)
                ->pluck('branch_id', 'id');

            foreach ($ingredientIds as $ingredientId) {
                if ((int) $branchIdsByIngredient->get($ingredientId) !== (int) $menuItem->branch_id) {
                    $validator->errors()->add('ingredients', 'Semua bahan baku harus berasal dari cabang yang sama dengan menu.');

                    return;
                }
            }
        });
    }
}
