<?php

namespace App\Http\Requests\Settings;

use Illuminate\Contracts\Validation\ValidationRule;
use Illuminate\Foundation\Http\FormRequest;

class SaveTaxServiceChargeRequest extends FormRequest
{
    /**
     * Determine if the user is authorized to make this request.
     */
    public function authorize(): bool
    {
        return true;
    }

    /**
     * Get the validation rules that apply to the request.
     *
     * @return array<string, ValidationRule|array<mixed>|string>
     */
    public function rules(): array
    {
        return [
            'id' => ['required', 'integer', 'exists:tax_service_charge_configurations,id'],
            'tax_type' => ['required', 'string', 'in:percent,nominal'],
            'tax_rate' => ['required', 'numeric', 'min:0', 'max:100'],
            'service_charge_type' => ['required', 'string', 'in:percent,nominal'],
            'service_charge_rate' => ['required', 'numeric', 'min:0', 'max:100'],
            'is_tax_active' => ['required', 'boolean'],
            'is_service_charge_active' => ['required', 'boolean'],
        ];
    }
}
