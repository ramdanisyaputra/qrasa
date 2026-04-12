<?php

namespace App\Http\Requests\DiningTables;

use Illuminate\Contracts\Validation\ValidationRule;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class SaveDiningTableRequest extends FormRequest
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
        $table = $this->route('dining_table');

        return [
            'branch_id' => [
                'required',
                'integer',
                'exists:branches,id',
            ],
            'code' => [
                'required',
                'string',
                'max:20',
                Rule::unique('dining_tables', 'code')
                    ->where(fn ($query) => $query->where('branch_id', $this->input('branch_id')))
                    ->ignore($table?->id),
            ],
            'seats' => ['required', 'integer', 'min:1', 'max:20'],
            'status' => ['required', Rule::in(['available', 'occupied', 'reserved', 'maintenance'])],
        ];
    }
}
