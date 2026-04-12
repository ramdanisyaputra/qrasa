<?php

namespace App\Http\Requests\Menu;

use Illuminate\Contracts\Validation\ValidationRule;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class SaveMenuCategoryRequest extends FormRequest
{
    /**
     * Determine if the user is authorized to make this request.
     */
    public function authorize(): bool
    {
        return $this->user() !== null;
    }

    /**
     * Get the validation rules that apply to the request.
     *
     * @return array<string, ValidationRule|array<mixed>|string>
     */
    public function rules(): array
    {
        $category = $this->route('menu_category');

        return [
            'branch_id' => [
                'required',
                'integer',
                'exists:branches,id',
            ],
            'name' => [
                'required',
                'string',
                'max:120',
                Rule::unique('menu_categories', 'name')
                    ->where(fn ($query) => $query->where('branch_id', (int) $this->input('branch_id')))
                    ->ignore($category?->id),
            ],
            'sort_order' => ['nullable', 'integer', 'min:0', 'max:9999'],
            'is_active' => ['nullable', 'boolean'],
        ];
    }
}
