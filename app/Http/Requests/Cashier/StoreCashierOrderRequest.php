<?php

namespace App\Http\Requests\Cashier;

use App\Enums\OrderSource;
use Illuminate\Contracts\Validation\ValidationRule;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class StoreCashierOrderRequest extends FormRequest
{
    protected function prepareForValidation(): void
    {
        $orderSource = $this->input('order_source');

        if (! is_string($orderSource) || $orderSource === '') {
            $orderSource = OrderSource::Manual->value;
        }

        $normalized = [
            'checkout_action' => $this->input('checkout_action') ?: 'save',
            'order_source' => $orderSource,
        ];

        if ($this->input('dining_table_id') === '') {
            $normalized['dining_table_id'] = null;
        }

        if ($orderSource !== OrderSource::Manual->value) {
            $normalized['dining_table_id'] = null;
        }

        $this->merge($normalized);
    }

    /**
     * Determine if the user is authorized to make this request.
     */
    public function authorize(): bool
    {
        $branchId = (int) $this->input('branch_id');

        if ($branchId <= 0) {
            return false;
        }

        return $this->user()?->hasBranchPermission($branchId, 'manage-orders') ?? false;
    }

    /**
     * Get the validation rules that apply to the request.
     *
     * @return array<string, ValidationRule|array<mixed>|string>
     */
    public function rules(): array
    {
        $branchId = (int) $this->input('branch_id');
        $orderSource = $this->input('order_source');

        return [
            'branch_id' => ['required', 'integer', 'exists:branches,id'],
            'checkout_action' => ['required', 'string', Rule::in(['save', 'pay', 'pay_print'])],
            'order_source' => ['required', Rule::enum(OrderSource::class)],
            'dining_table_id' => [
                Rule::requiredIf($orderSource === OrderSource::Manual->value),
                'nullable',
                'integer',
                Rule::exists('dining_tables', 'id')
                    ->where(fn ($query) => $query->where('branch_id', $branchId)),
            ],
            'customer_name' => ['nullable', 'string', 'max:120'],
            'customer_phone' => ['nullable', 'string', 'max:30'],
            'notes' => ['nullable', 'string', 'max:1000'],
            'promo_code' => ['nullable', 'string', 'max:50'],
            'payment_method' => [
                Rule::requiredIf(in_array($this->input('checkout_action'), ['pay', 'pay_print'], true)),
                'nullable',
                'string',
                Rule::in(['cash', 'manual_transfer', 'qris', 'card', 'ewallet']),
            ],
            'payment_reference' => ['nullable', 'string', 'max:120'],
            'items' => ['required', 'array', 'min:1', 'max:50'],
            'items.*.menu_item_id' => [
                'required',
                'integer',
                Rule::exists('menu_items', 'id')
                    ->where(fn ($query) => $query
                        ->where('branch_id', $branchId)
                        ->where('is_available', true)),
            ],
            'items.*.quantity' => ['required', 'integer', 'min:1', 'max:99'],
            'items.*.notes' => ['nullable', 'string', 'max:500'],
        ];
    }

    public function messages(): array
    {
        return [
            'dining_table_id.required' => 'Choose a customer table for dine-in orders.',
            'dining_table_id.exists' => 'The selected table was not found in this branch.',
        ];
    }
}
