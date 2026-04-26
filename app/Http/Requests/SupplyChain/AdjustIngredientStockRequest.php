<?php

namespace App\Http\Requests\SupplyChain;

use App\Models\Ingredient;
use Illuminate\Contracts\Validation\ValidationRule;
use Illuminate\Foundation\Http\FormRequest;

class AdjustIngredientStockRequest extends FormRequest
{
    /**
     * Determine if the user is authorized to make this request.
     */
    public function authorize(): bool
    {
        /** @var Ingredient|null $ingredient */
        $ingredient = $this->route('ingredient');

        return $ingredient !== null
            && ($this->user()?->hasBranchPermission((int) $ingredient->branch_id, 'manage-supply-chain') ?? false);
    }

    /**
     * Get the validation rules that apply to the request.
     *
     * @return array<string, ValidationRule|array<mixed>|string>
     */
    public function rules(): array
    {
        return [
            'quantity_change' => ['required', 'numeric', 'not_in:0'],
            'notes' => ['required', 'string', 'max:500'],
        ];
    }
}
