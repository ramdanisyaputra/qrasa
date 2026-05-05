<?php

namespace App\Http\Requests\Settings;

use Illuminate\Contracts\Validation\ValidationRule;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Validator;

class SaveTaxServiceChargeRequest extends FormRequest
{
    /**
     * Determine if the user is authorized to make this request.
     */
    public function authorize(): bool
    {
        $branch = $this->route('branch');

        return $branch !== null
            && ($this->user()?->hasBranchPermission($branch, 'manage-tax-settings') ?? false);
    }

    /**
     * Get the validation rules that apply to the request.
     *
     * @return array<string, ValidationRule|array<mixed>|string>
     */
    public function rules(): array
    {
        return [
            'tax_type' => ['required', 'string', 'in:percent,nominal'],
            'tax_rate' => ['required', 'numeric', 'min:0'],
            'service_charge_type' => ['required', 'string', 'in:percent,nominal'],
            'service_charge_rate' => ['required', 'numeric', 'min:0'],
            'is_tax_active' => ['required', 'boolean'],
            'is_service_charge_active' => ['required', 'boolean'],
        ];
    }

    public function withValidator(Validator $validator): void
    {
        $validator->after(function (Validator $validator): void {
            if ($this->string('tax_type')->toString() === 'percent' && (float) $this->input('tax_rate', 0) > 100) {
                $validator->errors()->add('tax_rate', 'Tax percentage cannot be greater than 100%.');
            }

            if ($this->string('service_charge_type')->toString() === 'percent' && (float) $this->input('service_charge_rate', 0) > 100) {
                $validator->errors()->add('service_charge_rate', 'Service charge percentage cannot be greater than 100%.');
            }
        });
    }
}
